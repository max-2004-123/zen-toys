# 互動沉浸式小品集（Aetherium & Pluvio）

免建置、打開瀏覽器就能直接玩的兩個互動視覺與聲音體驗：

## 1. Aetherium — 互動生態箱（Boids 群體模擬）
- **入口**：`index.html`（GitHub Pages：[`https://max-2004-123.github.io/zen-toys/`](https://max-2004-123.github.io/zen-toys/)）
- **特色**：
  - 三種生態主題一鍵切換：**深海秘境**、**錦鯉禪池**、**星際螢光**
  - Spatial Grid 最佳化的 Boids 群游物理與多節點游動軀幹／尾鰭
  - 互動工具：餵食、引導、漩渦、驚擾波紋、繪製礁石障礙物、掠食者
  - 即時參數面板、四組行為預設、Web Audio 療癒音效與純享模式（`H`）

## 2. Pluvio — 雨夜窗畔（Rainy Window）
- **入口**：`rainy-window/index.html`（GitHub Pages：[`https://max-2004-123.github.io/zen-toys/rainy-window/`](https://max-2004-123.github.io/zen-toys/rainy-window/)）
- **特色**：
  - 三種窗外雨景：**東京雨夜**、**深夜咖啡**、**山林夜雨**（含動態車燈散景與閃電）
  - 真實感雨滴累積融合、重力蜿蜒滑落並於起霧玻璃留下清晰水痕
  - 滑鼠拖曳可像手指一樣**擦開起霧的玻璃**或寫字畫圖，支援一鍵扇形**雨刷（`W`）**與重新**起霧（`F`）**
  - Web Audio 即時環境音混音台：雨聲滴答、遠處雷鳴、暖爐劈啪聲與深夜 Lo-fi 電鋼琴和弦

## 本機執行
直接雙擊 `index.html` 或 `rainy-window/index.html`，或在專案目錄啟動靜態伺服器：
```bash
python -m http.server 8765
```
