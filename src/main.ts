import './styles.css';
import { OfficeEngine } from './engine';
import { UI } from './ui';
import { BridgeClient } from './bridge';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const bridge = new BridgeClient(localStorage.getItem('ai-office.bridge'));
const ui = new UI(bridge);

const engine = new OfficeEngine(canvas, {
  onLog: (agent, text, key) => ui.log(agent, text, key),
  onStatus: (id, text, state) => ui.status(id, text, state),
  onTaskState: (state, label) => ui.taskState(state, label),
  onDeliverable: (d, reopened) => ui.deliverable(d, reopened),
  onToast: (text, tone) => ui.toast(text, tone),
  onBusy: (busy) => ui.busy(busy),
  onCamera: (following) => ui.camera(following),
});

ui.attach(engine);

const prepareFonts = async (): Promise<void> => {
  try {
    await Promise.all([
      document.fonts.load('600 14px Pretendard'),
      document.fonts.load('800 14px Pretendard'),
    ]);
    await document.fonts.ready;
  } catch {
    /* fall back to system fonts */
  }
  engine.resize();
};

void prepareFonts();
void ui.tryAutoConnect();

declare global {
  interface Window {
    aiOffice: { engine: OfficeEngine; ui: UI; bridge: BridgeClient };
  }
}
window.aiOffice = { engine, ui, bridge };
