// 入口文件：组装所有子系统并启动游戏循环。

import './styles/style.css';
import { InputManager } from './game/InputManager.js';
import { AudioSystem } from './game/AudioSystem.js';
import { SaveSystem } from './game/SaveSystem.js';
import { Game } from './game/Game.js';
import { GameUI } from './ui/GameUI.js';
import { resolveViewportMetrics } from './ui/ViewportManager.js';

const canvas = document.getElementById('game-canvas');

const saveSystem = new SaveSystem();
const audio = new AudioSystem();
const input = new InputManager(window);

const game = new Game({ canvas, input, audio, saveSystem });
const ui = new GameUI({ game, saveSystem, audio, input });
game.setUI(ui);
ui.init();
// 调试 / 自动化测试用：当前视口状态与纯函数视口尺寸解析
game.debug.viewport = () => (ui.viewportManager ? ui.viewportManager.getState() : null);
game.debug.immersive = () => (ui.viewportManager ? ui.viewportManager.getImmersive() : null);
game.debug.measureViewport = (sample) => resolveViewportMetrics(sample);
game.start();

// 页面隐藏 / 刷新 / 关闭前保存进度（覆盖暂停时切后台、直接刷新等场景）
const saveOnLeave = () => game.handlePageHide();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) saveOnLeave();
});
window.addEventListener('pagehide', saveOnLeave);
window.addEventListener('beforeunload', saveOnLeave);

// 暴露调试/自动化测试句柄（不影响正常游玩）
window.__DINO__ = game;
