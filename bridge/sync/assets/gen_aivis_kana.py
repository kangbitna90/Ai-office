#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
AivisSpeech 가나 104자 음성 일괄 생성 스크립트
PC AivisSpeech API (http://127.0.0.1:10101)를 호출하여 104자 mp3를 생성합니다.
"""
import os
import sys
import json
import time
import urllib.request
import urllib.parse
import subprocess

API_BASE = "http://127.0.0.1:10101"

def check_server():
    try:
        req = urllib.request.Request(f"{API_BASE}/version")
        with urllib.request.urlopen(req, timeout=5) as res:
            return res.read().decode('utf-8').strip()
    except Exception as e:
        return None

def get_speakers():
    req = urllib.request.Request(f"{API_BASE}/speakers")
    with urllib.request.urlopen(req, timeout=5) as res:
        return json.loads(res.read().decode('utf-8'))

def pick_speaker(speakers):
    # 1순위: コハク (Kohaku)
    for sp in speakers:
        name = sp.get("name", "")
        if "コハク" in name or "Kohaku" in name or "kohaku" in name:
            styles = sp.get("styles", [])
            for st in styles:
                if "ノーマル" in st.get("name", "") or "Normal" in st.get("name", ""):
                    return st["id"], f"{name} ({st.get('name')})"
            if styles:
                return styles[0]["id"], f"{name} ({styles[0].get('name')})"

    # 2순위: 일본어 여성 음성
    for sp in speakers:
        name = sp.get("name", "")
        styles = sp.get("styles", [])
        if styles:
            return styles[0]["id"], f"{name} ({styles[0].get('name')})"

    raise RuntimeError("사용 가능한 AivisSpeech 스피커가 없습니다.")

def synthesize(text, speaker_id, out_wav_path, speed=0.92, post_silence=0.20, pre_silence=0.10):
    # 1) Audio Query
    params = urllib.parse.urlencode({"text": text, "speaker": speaker_id})
    url_query = f"{API_BASE}/audio_query?{params}"
    req = urllib.request.Request(url_query, method="POST")
    with urllib.request.urlopen(req, timeout=10) as res:
        query_data = json.loads(res.read().decode('utf-8'))

    # 파라미터 조정
    query_data["speedScale"] = speed
    query_data["postPhonemeLength"] = post_silence
    query_data["prePhonemeLength"] = pre_silence

    # 2) Synthesis
    url_synth = f"{API_BASE}/synthesis?speaker={speaker_id}"
    body = json.dumps(query_data).encode('utf-8')
    req_synth = urllib.request.Request(url_synth, data=body, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req_synth, timeout=15) as res:
        wav_bytes = res.read()

    with open(out_wav_path, "wb") as f:
        f.write(wav_bytes)

def convert_wav_to_mp3(wav_path, mp3_path):
    os.makedirs(os.path.dirname(mp3_path), exist_ok=True)
    cmd = [
        "ffmpeg", "-y", "-i", wav_path,
        "-ac", "1", "-ar", "24000", "-b:a", "64k",
        mp3_path
    ]
    subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)

def main():
    script_dir = os.path.dirname(os.path.abspath(__file__))
    json_path = os.path.join(script_dir, "kana_104_list.json")
    if not os.path.exists(json_path):
        json_path = "kana_104_list.json"
    
    with open(json_path, "r", encoding="utf-8") as f:
        kana_list = json.load(f)

    ver = check_server()
    if not ver:
        print("[ERROR] AivisSpeech 서버(http://127.0.0.1:10101)에 연결할 수 없습니다.")
        print("AivisSpeech 프로그램이 실행되어 있는지 확인해 주세요.")
        sys.exit(1)

    print(f"[OK] AivisSpeech 연결 성공: 버전 {ver}")
    speakers = get_speakers()
    sp_id, sp_name = pick_speaker(speakers)
    print(f"[OK] 선택된 스피커: ID {sp_id} - {sp_name}")

    # 작업 임시 디렉토리
    tmp_dir = os.path.join(script_dir, "_tmp_aivis_wav")
    os.makedirs(tmp_dir, exist_ok=True)

    # 출력 루트 (인자로 주어지면 사용, 아니면 kanji_site/audio 또는 현재 디렉토리/output_audio)
    target_site_audio = None
    if len(sys.argv) > 1:
        target_site_audio = sys.argv[1]
    else:
        # 일반적인 경로 후보
        candidates = [
            r"C:\클로드코드_\kanji_site\audio",
            os.path.abspath("audio"),
            os.path.join(os.getcwd(), "audio")
        ]
        for c in candidates:
            if os.path.exists(os.path.dirname(c)):
                target_site_audio = c
                break

    if not target_site_audio:
        target_site_audio = os.path.join(script_dir, "output_audio")

    print(f"[INFO] 오디오 출력 대상: {target_site_audio}")
    os.makedirs(target_site_audio, exist_ok=True)

    # 개별 백업 폴더
    backup_dir = os.path.join(script_dir, "reports_kana_aivis_104")
    os.makedirs(backup_dir, exist_ok=True)

    success_count = 0
    mp3_files_in_order = []

    print(f"[START] 104자 음성 생성 시작 (스피커: {sp_name})...")
    for i, item in enumerate(kana_list):
        char = item["char"]
        h = item["hash"]
        wav_file = os.path.join(tmp_dir, f"{h}.wav")
        dest_mp3 = os.path.join(target_site_audio, h[:2], f"{h}.mp3")
        backup_mp3 = os.path.join(backup_dir, f"{i+1:03d}_{char}_{h}.mp3")

        try:
            synthesize(char, sp_id, wav_file)
            convert_wav_to_mp3(wav_file, dest_mp3)
            # 백업 폴더에도 복사
            with open(dest_mp3, "rb") as rf, open(backup_mp3, "wb") as wf:
                wf.write(rf.read())
            
            mp3_files_in_order.append(dest_mp3)
            success_count += 1
            if (i + 1) % 10 == 0 or i == 0 or i == len(kana_list) - 1:
                print(f"[{i+1}/{len(kana_list)}] '{char}' ({item['ko']}) -> {dest_mp3}")
        except Exception as e:
            print(f"[FAIL] '{char}' 생성 실패: {e}")

    # 미리듣기 파일 생성 (あいうえお 5자)
    sample_5_mp3 = os.path.join(script_dir, "kana_sample_aiueo_aivis.mp3")
    if len(mp3_files_in_order) >= 5:
        inputs = []
        filter_complex = []
        for idx in range(5):
            inputs.extend(["-i", mp3_files_in_order[idx]])
            filter_complex.append(f"[{idx}:a]")
        filter_complex.append(f"concat=n=5:v=0:a=1[outa]")
        cmd = ["ffmpeg", "-y"] + inputs + ["-filter_complex", "".join(filter_complex), "-map", "[outa]", sample_5_mp3]
        subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        print(f"[OK] 5자 샘플 미리듣기 파일 생성: {sample_5_mp3}")

    print(f"\n[DONE] 총 {len(kana_list)}자 중 {success_count}자 생성 완료!")

if __name__ == "__main__":
    main()
