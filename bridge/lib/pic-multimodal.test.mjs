/**
 * 연상그림 교차검수 — 멀티모달 요청 본문 통합 테스트 (가짜 OpenAI·Gemini 서버)
 *
 * 실제 모델을 부르지 않고, 브릿지가 그림 6장을 어떤 모양으로 보내는지 확인한다.
 *   · Gemini : contents[0].parts = [텍스트, 라벨, inlineData(image/webp), …] 6장
 *   · OpenAI : messages[1].content = [텍스트, 라벨, image_url(data:image/webp;base64,…, detail:auto), …] 6장
 *   · 그림 바이트가 진짜 webp 인지(RIFF….WEBP)까지 확인
 *   · 같은 그림 묶음이 두 모델에 동시에 가는지, 보고서가 합의/단독으로 나뉘는지 확인
 *
 * 데이터는 PIC_MAX_CHARS=12 로 앞 12자만 본다 (그림은 로컬 kanji_site/img → 없으면 GitHub Pages).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const bridgeDir = path.resolve(here, '..');

const readBody = (req) =>
  new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => resolve(data));
  });

function jsonResponse(res, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
}

const answer = (items, model) => {
  const issues = [];
  for (const c of items) {
    const cp = c.codePointAt(0);
    if (cp % 3 === 0) issues.push({ c, type: 'fake_text', where: '그림 가운데', problem: '(가짜 서버) 그림 안 글자', confidence: 'high' });
    if (model === 'gemini' && cp % 5 === 0) issues.push({ c, type: 'missing_part', problem: '(가짜 서버) 조각 누락' });
    if (model === 'gpt' && cp % 7 === 0) issues.push({ c, type: 'mismatch', problem: '(가짜 서버) 엉뚱한 그림' });
  }
  return JSON.stringify({ checked: items, issues });
};

test('그림 6장이 OpenAI image_url · Gemini inlineData 로 같은 묶음으로 나간다', { timeout: 120000 }, async () => {
  const geminiCalls = [];
  const openaiCalls = [];
  const fake = http.createServer(async (req, res) => {
    const raw = await readBody(req);
    if (req.url.includes(':generateContent')) {
      const body = JSON.parse(raw || '{}');
      const items = [];
      for (const part of body.contents?.[0]?.parts || []) {
        const m = /— 그림 \d+: (.)/.exec(part.text || '');
        if (m) items.push(m[1]);
      }
      geminiCalls.push(body);
      return jsonResponse(res, { candidates: [{ content: { parts: [{ text: answer(items, 'gemini') }] } }] });
    }
    if (req.url.includes('/v1/chat/completions')) {
      const body = JSON.parse(raw || '{}');
      const content = body.messages?.[1]?.content || [];
      const items = [];
      for (const part of Array.isArray(content) ? content : []) {
        const m = /— 그림 \d+: (.)/.exec(part.text || '');
        if (m) items.push(m[1]);
      }
      openaiCalls.push(body);
      return jsonResponse(res, { choices: [{ message: { content: answer(items, 'gpt') } }] });
    }
    res.writeHead(404);
    res.end('{}');
  });
  await new Promise((r) => fake.listen(0, '127.0.0.1', r));
  const fakePort = fake.address().port;

  const port = 3900 + Math.floor(Math.random() * 80);
  const child = spawn(process.execPath, ['server.mjs', '--port', String(port)], {
    cwd: bridgeDir,
    env: {
      ...process.env,
      PORT: String(port),
      GEMINI_API_KEY: 'test-key',
      OPENAI_API_KEY: 'test-key',
      GEMINI_API_BASE: `http://127.0.0.1:${fakePort}/gemini`,
      OPENAI_API_BASE: `http://127.0.0.1:${fakePort}/openai`,
      GEMINI_MIN_INTERVAL_MS: '0',
      GEMINI_RETRY_ATTEMPTS: '1',
      PIC_MAX_CHARS: '12',
      PIC_BATCH_SIZE: '6',
      SYNC_REPO: 'test/none',
      GITHUB_TOKEN: '',
      OLLAMA: '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let output = '';
  child.stdout.on('data', (d) => (output += d));
  child.stderr.on('data', (d) => (output += d));

  const base = `http://127.0.0.1:${port}`;
  try {
    // 브릿지가 뜰 때까지
    let up = false;
    for (let i = 0; i < 100; i += 1) {
      await new Promise((r) => setTimeout(r, 200));
      try {
        const health = await fetch(`${base}/api/health`).then((r) => r.json());
        if (health?.ok) {
          up = true;
          break;
        }
      } catch {
        /* 아직 */
      }
    }
    assert.ok(up, `브릿지가 뜨지 않았습니다.\n${output.slice(-1500)}`);
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    assert.equal(health.pic.mode, 'kanji-pic-crosscheck');
    assert.equal(health.pic.batchSize, 6);
    assert.deepEqual(health.pic.levels, [5, 4, 3]);

    const started = await fetch(`${base}/api/task`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: '연상그림 검수 N5~N3', title: '연상그림 검수', mode: 'kanji-pic-crosscheck', skipAgents: ['claude'] }),
    }).then((r) => r.json());
    assert.equal(started.ok, true);
    assert.deepEqual(started.stages, ['gemini', 'gpt']);

    let task = null;
    for (let i = 0; i < 300; i += 1) {
      await new Promise((r) => setTimeout(r, 300));
      task = await fetch(`${base}/api/task/${started.id}`).then((r) => r.json());
      if (task.status === 'done' || task.status === 'error') break;
    }
    assert.equal(task.status, 'done', `작업 실패: ${task.error}\n${output.slice(-1200)}`);

    // 1) 두 모델이 같은 배치 수만큼 호출됨
    assert.equal(geminiCalls.length, 2);
    assert.equal(openaiCalls.length, 2);

    // 2) Gemini 본문 — 텍스트 + 라벨 + inlineData(image/webp) × 6
    const gb = geminiCalls[0];
    assert.match(gb.contents[0].parts[0].text, /연상 해설\(pic_ko\)/);
    assert.equal(gb.generationConfig.responseMimeType, 'application/json');
    assert.equal(gb.generationConfig.temperature, 0.1);
    const gImages = gb.contents[0].parts.filter((p) => p.inlineData);
    assert.equal(gImages.length, 6);
    for (const p of gImages) {
      assert.equal(p.inlineData.mimeType, 'image/webp');
      const buf = Buffer.from(p.inlineData.data, 'base64');
      assert.ok(buf.length > 500, '그림 바이트가 너무 작습니다');
      assert.equal(buf.subarray(0, 4).toString('latin1'), 'RIFF');
      assert.equal(buf.subarray(8, 12).toString('latin1'), 'WEBP');
    }

    // 3) OpenAI 본문 — 텍스트 + 라벨 + image_url(data:image/webp;base64, detail auto) × 6
    const ob = openaiCalls[0];
    assert.equal(ob.response_format?.type, 'json_object');
    assert.equal(ob.temperature, 0.1);
    const oContent = ob.messages[1].content;
    assert.ok(Array.isArray(oContent));
    const oImages = oContent.filter((p) => p.type === 'image_url');
    assert.equal(oImages.length, 6);
    for (const p of oImages) {
      assert.match(p.image_url.url, /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/);
      assert.equal(p.image_url.detail, 'auto');
    }

    // 4) 같은 그림 묶음이 두 모델에 같은 순서로
    const geminiChars = gb.contents[0].parts.map((p) => /— 그림 \d+: (.)/.exec(p.text || '')?.[1]).filter(Boolean);
    const openaiChars = oContent.map((p) => /— 그림 \d+: (.)/.exec(p.text || '')?.[1]).filter(Boolean);
    assert.equal(geminiChars.length, 6);
    assert.deepEqual(geminiChars, openaiChars);

    // 5) 보고서 형식
    const body = task.deliverable.body;
    assert.match(body, /## 두 모델이 함께 지적한 문제 \(합의\)/);
    assert.match(body, /## 한 모델만 지적한 항목 \(확인 필요\)/);
    assert.match(body, /## 실행 통계/);
    assert.match(body, /`img\/[0-9a-f]{4,5}\.webp`/);
    assert.match(body, /N5 12자/);
    assert.match(body, /배치: 전체 2개 · 성공 2 · 실패 0/);
    // 두 모델이 함께 지적한 것이 합의 표에 실제로 들어간다
    const agreedBlock = body.split('## 두 모델이 함께 지적한 문제 (합의)')[1].split('## 한 모델만')[0];
    assert.match(agreedBlock, /\| 1 \| . \| N5 \| 가짜 글자 \|/);
    assert.doesNotMatch(body, /\/workspace\//);

    // 정리 — 이 테스트가 만든 결과 파일
    await fs.rm(path.join(bridgeDir, 'out', `${started.id}.md`), { force: true });
    await fs.rm(path.join(bridgeDir, 'tasks', 'outbox', `${started.id}.json`), { force: true });
  } finally {
    child.kill();
    await new Promise((r) => fake.close(r));
  }
});
