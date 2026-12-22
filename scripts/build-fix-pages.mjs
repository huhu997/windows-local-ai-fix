import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const siteDir = path.join(rootDir, "site");
const fixesDir = path.join(siteDir, "fixes");
const indexPath = path.join(siteDir, "index.html");

const indexHtml = fs.readFileSync(indexPath, "utf-8");

// Extract SITE_CONFIG and FIXES_DATA cleanly from site/index.html
const cfgMatch = indexHtml.match(/const SITE_CONFIG = (\{[\s\S]*?\n    \});/);
const dataMatch = indexHtml.match(/const FIXES_DATA = (\[[\s\S]*?\n    \]);/);
if (!cfgMatch || !dataMatch) {
  throw new Error("Could not extract SITE_CONFIG or FIXES_DATA from site/index.html");
}

const sandbox = {};
vm.runInNewContext(`SITE_CONFIG = ${cfgMatch[1]}; FIXES_DATA = ${dataMatch[1]};`, sandbox);
const { SITE_CONFIG, FIXES_DATA } = sandbox;

if (!Array.isArray(FIXES_DATA) || FIXES_DATA.length < 22) {
  throw new Error(`Expected >= 22 fixes, got ${FIXES_DATA?.length}`);
}

fs.mkdirSync(fixesDir, { recursive: true });

function escHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const todayIso = new Date().toISOString().slice(0, 10);

function buildCleanDesc(brief, errSnippet) {
  const base = String(brief || "").trim();
  const errParts = String(errSnippet || "").split(/\s*\/\s*/).map((s) => s.trim()).filter(Boolean);
  let out = base;
  for (const part of errParts) {
    const sep = out === base ? " 常见报错：" : " / ";
    if ((out + sep + part).length <= 165) {
      out += sep + part;
    } else {
      break;
    }
  }
  return out;
}

function renderFixPage(item, idx, allItems) {
  const prev = idx > 0 ? allItems[idx - 1] : null;
  const next = idx < allItems.length - 1 ? allItems[idx + 1] : null;
  const related = allItems.filter((other) => other.category === item.category && other.id !== item.id).slice(0, 3);
  const baseUrl = SITE_CONFIG.siteUrl.replace(/\/+$/, "");
  const pageUrl = `${baseUrl}/fixes/fix-${item.id}`;
  const imgRel = item.image ? item.image.replace(/^\.\//, "../") : "";
  const desc = buildCleanDesc(item.brief, item.errorSnippet);

  const ldJson = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Windows 本地 AI 环境排错与工具箱", item: `${baseUrl}/` },
          { "@type": "ListItem", position: 2, name: `#${item.id} ${item.category}`, item: pageUrl }
        ]
      },
      {
        "@type": "TechArticle",
        headline: item.title,
        description: desc,
        inLanguage: "zh-CN",
        url: pageUrl,
        dateModified: todayIso,
        author: { "@type": "Organization", name: "Windows Local AI Fix" }
      },
      {
        "@type": "FAQPage",
        mainEntity: [
          {
            "@type": "Question",
            name: item.title,
            acceptedAnswer: {
              "@type": "Answer",
              text: `${item.brief} 验证标准：${item.verify}`
            }
          }
        ]
      }
    ]
  }, null, 2);

  const stepsHtml = item.steps.map((step, sIdx) => `
      <div class="code-box">
        <div class="code-bar">
          <span class="code-bar-left"><span class="mac-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${escHtml(step.label)}</span></span>
          <button type="button" class="copy-btn" data-step-idx="${sIdx}">复制命令</button>
        </div>
        <pre><code>${escHtml(step.code)}</code></pre>
      </div>`).join("");

  const relatedHtml = related.length ? `
    <section class="card related-card">
      <h2 class="sec-h2">同分类相关排错（${escHtml(item.category)}）</h2>
      <ul class="rel-list">
        ${related.map((r) => `<li><a href="/fixes/fix-${r.id}">#${r.id} ${escHtml(r.title)}</a></li>`).join("")}
      </ul>
    </section>` : "";

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escHtml(item.title)} | Windows 本地 AI 排错 #${item.id}</title>
  <meta name="description" content="${escHtml(desc)}">
  <meta name="keywords" content="${escHtml(item.category)},Windows本地AI排错,${escHtml(item.errorSnippet)}">
  <meta name="robots" content="index, follow, max-image-preview:large">
  <meta name="theme-color" content="#0369a1">
  <link rel="canonical" href="${escHtml(pageUrl)}">
  <link rel="alternate" type="text/plain" href="/llms.txt" title="LLMs.txt">
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='14' fill='%230f172a'/%3E%3Crect x='0' y='0' width='64' height='6' rx='3' fill='%230369a1'/%3E%3Ctext x='32' y='43' text-anchor='middle' font-family='ui-monospace,Consolas,monospace' font-size='26' font-weight='800' fill='%23ffffff'%3EAI%3C/text%3E%3C/svg%3E">

  <meta property="og:type" content="article">
  <meta property="og:locale" content="zh_CN">
  <meta property="og:title" content="${escHtml(item.title)}">
  <meta property="og:description" content="${escHtml(desc)}">
  <meta property="og:url" content="${escHtml(pageUrl)}">
  <meta property="og:image" content="${baseUrl}/images/og-cover.png">
  <meta name="twitter:card" content="summary_large_image">

  <script type="application/ld+json">
${ldJson}
  </script>
  <style>
    :root {
      --bg: #f8fafc;
      --surface: #ffffff;
      --surface-subtle: #f1f5f9;
      --border: #e2e8f0;
      --border-strong: #cbd5e1;
      --text: #0f172a;
      --text-secondary: #334155;
      --text-muted: #64748b;
      --accent: #0369a1;
      --accent-hover: #075985;
      --accent-soft: #e0f2fe;
      --success: #047857;
      --success-soft: #d1fae5;
      --danger: #b91c1c;
      --danger-soft: #fef2f2;
      --code-bg: #0f172a;
      --code-bar: #1e293b;
      --code-text: #e2e8f0;
      --radius: 12px;
      --radius-sm: 8px;
      --font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif;
      --font-mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    * { box-sizing: border-box; }
    body { margin: 0; background: var(--bg); color: var(--text); font-family: var(--font-sans); font-size: 15px; line-height: 1.7; -webkit-font-smoothing: antialiased; }
    a { color: var(--accent); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .container { max-width: 920px; margin: 0 auto; padding: 0 20px; }
    .accent-strip { height: 3px; background: linear-gradient(90deg, #0c4a6e 0%, #0369a1 55%, #059669 100%); }
    .topbar { background: rgba(255,255,255,0.92); backdrop-filter: blur(10px); border-bottom: 1px solid var(--border); position: sticky; top: 0; z-index: 40; }
    .topbar-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-height: 56px; flex-wrap: wrap; padding: 8px 0; }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 700; color: var(--text); }
    .brand-badge { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; border-radius: 7px; background: var(--text); color: #fff; font-family: var(--font-mono); font-size: 12px; }
    .nav-links { display: flex; gap: 14px; font-size: 13.5px; font-weight: 600; align-items: center; }
    .nav-cta { background: var(--accent); color: #fff !important; padding: 5px 12px; border-radius: 999px; }
    .nav-cta:hover { background: var(--accent-hover); text-decoration: none; }

    .breadcrumb { margin: 22px 0 12px; font-size: 13px; color: var(--text-muted); display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    .card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); padding: 24px; margin-bottom: 18px; box-shadow: 0 1px 2px rgba(15,23,42,0.04); }
    .meta-row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 10px; }
    .fix-num { font-family: var(--font-mono); font-size: 12px; font-weight: 700; color: var(--text-muted); background: var(--surface-subtle); padding: 2px 8px; border-radius: 5px; }
    .cat-tag { font-size: 12px; font-weight: 700; color: var(--accent); background: var(--accent-soft); padding: 2px 10px; border-radius: 999px; }
    h1 { margin: 0 0 12px; font-size: clamp(20px, 3vw, 26px); line-height: 1.35; }
    .err-box { font-family: var(--font-mono); font-size: 12.5px; color: var(--danger); background: var(--danger-soft); border: 1px solid #fecaca; border-radius: 7px; padding: 8px 12px; margin-bottom: 14px; word-break: break-word; }
    .brief { margin: 0 0 16px; color: var(--text-secondary); font-size: 15px; }

    .figure-box { margin: 16px 0 20px; border: 1px solid var(--border); border-radius: 10px; overflow: hidden; background: #fff; }
    .figure-btn { display: block; width: 100%; border: 0; padding: 0; background: transparent; cursor: zoom-in; }
    .figure-btn img { display: block; width: 100%; height: auto; }
    .figure-cap { display: flex; justify-content: space-between; padding: 8px 14px; font-size: 12px; color: var(--text-muted); background: var(--surface-subtle); border-top: 1px solid var(--border); }

    .sec-h2 { margin: 20px 0 8px; font-size: 15.5px; color: var(--text); border-left: 3px solid var(--accent); padding-left: 10px; }
    .detail-list { margin: 0 0 14px; padding-left: 20px; color: var(--text-secondary); }
    .detail-list li { margin-bottom: 5px; }

    .code-box { border-radius: var(--radius-sm); overflow: hidden; border: 1px solid #1e293b; background: var(--code-bg); margin: 10px 0; }
    .code-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 8px 12px; background: var(--code-bar); border-bottom: 1px solid #334155; font-size: 12px; color: #cbd5e1; font-family: var(--font-mono); }
    .code-bar-left { display: flex; align-items: center; gap: 9px; overflow-wrap: anywhere; }
    .mac-dots { display: inline-flex; gap: 5px; }
    .mac-dots i { width: 9px; height: 9px; border-radius: 50%; display: block; }
    .mac-dots i:nth-child(1) { background: #ef4444; }
    .mac-dots i:nth-child(2) { background: #f59e0b; }
    .mac-dots i:nth-child(3) { background: #22c55e; }
    .copy-btn { background: rgba(255,255,255,0.1); color: #f8fafc; border: 1px solid rgba(255,255,255,0.2); border-radius: 5px; padding: 3px 10px; font-size: 12px; cursor: pointer; font-family: var(--font-sans); white-space: nowrap; }
    .copy-btn.copied { background: var(--success); border-color: var(--success); color: #fff; }
    pre { margin: 0; padding: 13px 14px; overflow-x: auto; font-family: var(--font-mono); font-size: 13px; line-height: 1.55; color: var(--code-text); }

    .verify-box { background: var(--success-soft); border: 1px solid #a7f3d0; color: #065f46; border-radius: var(--radius-sm); padding: 12px 14px; font-size: 14px; font-weight: 500; }

    .cta-box { background: linear-gradient(135deg, #f0f9ff 0%, #ffffff 70%); border: 1px solid #bae6fd; border-radius: var(--radius); padding: 20px; margin-bottom: 18px; }
    .cta-box h2 { margin: 0 0 6px; font-size: 16.5px; }
    .cta-box p { margin: 0 0 14px; font-size: 13.5px; color: var(--text-secondary); }
    .cta-btns { display: flex; gap: 10px; flex-wrap: wrap; }
    .tool-promo { background: linear-gradient(135deg, #fffbeb 0%, #ffffff 75%); border: 1px solid #fde68a; border-radius: var(--radius); padding: 18px 20px; margin-bottom: 18px; display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
    .tool-promo-main { flex: 1 1 360px; }
    .tool-promo-badge { display: inline-block; font-size: 11.5px; font-weight: 700; color: #92400e; background: #fef3c7; padding: 2px 9px; border-radius: 999px; margin-bottom: 6px; }
    .tool-promo h3 { margin: 0 0 4px; font-size: 15.8px; color: var(--text); }
    .tool-promo p { margin: 0; font-size: 13.2px; color: var(--text-secondary); }
    .tool-promo-act { display: flex; gap: 8px; flex-wrap: wrap; }
    .btn { display: inline-flex; align-items: center; gap: 6px; padding: 9px 15px; border-radius: 8px; font-size: 13.5px; font-weight: 600; border: 1px solid transparent; cursor: pointer; text-decoration: none; }
    .btn:hover { text-decoration: none; }
    .btn-primary { background: var(--accent); color: #fff; }
    .btn-primary:hover { background: var(--accent-hover); color: #fff; }
    .btn-secondary { background: #fff; color: var(--text); border-color: var(--border-strong); }
    .btn-secondary:hover { border-color: var(--accent); color: var(--accent); }

    .pager { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 20px; }
    .pager a { background: #fff; border: 1px solid var(--border); border-radius: 10px; padding: 12px 14px; font-size: 13px; color: var(--text); display: block; }
    .pager a:hover { border-color: var(--accent); text-decoration: none; }
    .pager small { display: block; color: var(--text-muted); margin-bottom: 3px; }
    .rel-list { margin: 0; padding-left: 18px; font-size: 14px; }
    .rel-list li { margin-bottom: 6px; }

    .lightbox { position: fixed; inset: 0; background: rgba(15,23,42,0.82); display: none; align-items: center; justify-content: center; padding: 20px; z-index: 100; }
    .lightbox.open { display: flex; }
    .lightbox-inner { max-width: 1000px; width: 100%; background: #fff; border-radius: 12px; overflow: hidden; }
    .lightbox-head { display: flex; justify-content: space-between; padding: 10px 16px; border-bottom: 1px solid var(--border); font-size: 13px; font-weight: 600; }
    .lightbox-inner img { display: block; width: 100%; height: auto; max-height: 80vh; object-fit: contain; }
    .footer { border-top: 1px solid var(--border); background: #fff; padding: 20px 0 32px; text-align: center; font-size: 13px; color: var(--text-muted); }
    @media (max-width: 680px) { .pager { grid-template-columns: 1fr; } .card { padding: 18px; } }
  </style>
</head>
<body>
  <div class="accent-strip" aria-hidden="true"></div>
  <header class="topbar">
    <div class="container topbar-inner">
      <a class="brand" href="/">
        <span class="brand-badge">AI</span>
        <span>Windows Local AI Fix</span>
      </a>
      <nav class="nav-links" aria-label="导航">
        <a href="/">← 全部 ${FIXES_DATA.length} 篇排错</a>
        <a href="/#smart-tools">显存 &amp; 自诊</a>
        <a href="/tools?from=fix-${item.id}" style="color:#92400e;">自媒体工具箱</a>
        <a class="nav-cta" href="/remote?from=fix-${item.id}#booking">1v1 远程解决</a>
      </nav>
    </div>
  </header>

  <main class="container">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <a href="/">首页</a>
      <span>/</span>
      <span>${escHtml(item.category)}</span>
      <span>/</span>
      <span>#fix-${item.id}</span>
    </nav>

    <article class="card">
      <div class="meta-row">
        <span class="fix-num">#fix-${item.id}</span>
        <span class="cat-tag">${escHtml(item.category)}</span>
      </div>
      <h1>${escHtml(item.title)}</h1>
      <div class="err-box">${escHtml(item.errorSnippet)}</div>
      <p class="brief">${escHtml(item.brief)}</p>

      ${imgRel ? `
      <figure class="figure-box">
        <button type="button" class="figure-btn" id="zoomBtn" data-src="${escHtml(imgRel)}" data-cap="${escHtml(item.imageCaption || item.title)}">
          <img src="${escHtml(imgRel)}" alt="${escHtml(item.imageCaption || item.title)}" width="880" height="340" loading="eager">
        </button>
        <figcaption class="figure-cap">
          <span>${escHtml(item.imageCaption || item.title)}</span>
          <span>点击图解放大查看</span>
        </figcaption>
      </figure>` : ""}

      <h2 class="sec-h2">一、触发症状（含原始英文报错）</h2>
      <ul class="detail-list">
        ${item.symptoms.map((s) => `<li>${escHtml(s)}</li>`).join("")}
      </ul>

      <h2 class="sec-h2">二、核心原因</h2>
      <ul class="detail-list">
        ${item.causes.map((c) => `<li>${escHtml(c)}</li>`).join("")}
      </ul>

      <h2 class="sec-h2">三、分步解决命令（点击右上角一键复制）</h2>
      ${stepsHtml}

      <h2 class="sec-h2">四、验证成功标准</h2>
      <div class="verify-box">${escHtml(item.verify)}</div>
    </article>

    <section class="cta-box">
      <h2>还卡在这一步？3 种省事工具直接用</h2>
      <p>先下载只读体检脚本排查硬件与环境变量；需要省事离线包或 15~30 分钟一次性跑通，可按需选择：</p>
      <div class="cta-btns">
        <a class="btn btn-secondary" href="../downloads/check-ai-env.bat" download="check-ai-env.bat">下载体检脚本 check-ai-env.bat</a>
        <a class="btn btn-secondary" href="${escHtml(SITE_CONFIG.netdiskUrl)}" target="_blank" rel="noopener noreferrer">免费领 5GB+ 省事资料包（夸克）</a>
        <a class="btn btn-primary" href="/remote?from=fix-${item.id}#booking">1v1 远程跑通（自动带入 #fix-${item.id}）</a>
        ${SITE_CONFIG.cloudGpuUrl && ["04", "07", "11", "12", "17", "18", "21", "23"].includes(item.id) ? `<a class="btn btn-secondary" href="${escHtml(SITE_CONFIG.cloudGpuUrl)}" target="_blank" rel="noopener noreferrer">显存不够？租云端 4090 算力（优云智算）</a>` : ""}
        <button type="button" class="btn btn-secondary" id="copyPageUrlBtn">复制本页链接</button>
      </div>
    </section>

    ${(() => {
      const isMediaTrack = ["漫剧 & 视频", "配音 & 角色一致", "数字人口播", "ComfyUI"].includes(item.category);
      if (isMediaTrack) {
        return `<section class="tool-promo">
      <div class="tool-promo-main">
        <span class="tool-promo-badge">🎬 环境跑通后提效 · 免年费本地买断</span>
        <h3>做漫剧 / 口播 / 短视频？试试 Media Toolkit 自媒体轻量工具箱（¥29.9）</h3>
        <p>内置 FFmpeg 双击即用：12 平台热点雷达 + 微软免费高清配音出 SRT + 口播自动去静音跳切 + 9:16 横转竖 + Whisper 离线提字幕 + AI 抠图，省下每年 ¥268+ 剪辑会员费。</p>
      </div>
      <div class="tool-promo-act">
        <a class="btn btn-primary" href="/tools?from=fix-${item.id}#media-toolkit">查看工具箱详情 &rarr;</a>
        <a class="btn btn-secondary" href="/tools?from=fix-${item.id}">全部小工具</a>
      </div>
    </section>`;
      }
      return `<section class="tool-promo">
      <div class="tool-promo-main">
        <span class="tool-promo-badge">🔥 创作者破冰神器 · 零年费断网可用</span>
        <h3>顺手发公众号 / 小红书？双平台一键排版制卡器永久买断（¥9.9）</h3>
        <p>单文件离线 HTML 浏览器双击即开：公众号富文本一键粘贴 + 小红书 1080×1440 3:4 超清无水印卡片导出，附赠 5 套去 AI 味拆卡指令库，告别 ¥199/年排版会员。</p>
      </div>
      <div class="tool-promo-act">
        <a class="btn btn-primary" href="/tools?from=fix-${item.id}#layout-card">查看 ¥9.9 永久版 &rarr;</a>
        <a class="btn btn-secondary" href="/tools?from=fix-${item.id}">全部小工具</a>
      </div>
    </section>`;
    })()}

    ${relatedHtml}

    <nav class="pager" aria-label="上下篇导航">
      <div>${prev ? `<a href="/fixes/fix-${prev.id}"><small>← 上一篇 (#${prev.id})</small>${escHtml(prev.title)}</a>` : `<a href="/"><small>← 返回目录</small>查看全部 ${FIXES_DATA.length} 篇报错排查库</a>`}</div>
      <div>${next ? `<a href="/fixes/fix-${next.id}"><small>下一篇 (#${next.id}) →</small>${escHtml(next.title)}</a>` : `<a href="/remote?from=fix-${item.id}#booking"><small>直达服务 →</small>预约 1v1 安全远程排错</a>`}</div>
    </nav>
  </main>

  <div id="lightbox" class="lightbox" role="dialog" aria-modal="true">
    <div class="lightbox-inner">
      <div class="lightbox-head">
        <span id="lbCap">图解预览</span>
        <button type="button" id="lbClose" class="btn btn-secondary" style="padding:3px 10px;font-size:12px;">关闭 (ESC)</button>
      </div>
      <img id="lbImg" src="" alt="">
    </div>
  </div>

  <footer class="footer">
    <div class="container">
      <a href="/">返回首页（${FIXES_DATA.length} 篇排查库）</a> ·
      <a href="/tools?from=fix-${item.id}">自媒体小工具商店</a> ·
      <a href="/remote?from=fix-${item.id}#booking">1v1 远程排错</a> ·
      <a href="${escHtml(SITE_CONFIG.githubRepo)}/issues" target="_blank" rel="noopener noreferrer">GitHub 开源 Issue 档案</a> ·
      <a href="/llms.txt">llms.txt</a>
    </div>
  </footer>

  <script>
    const STEPS_CODE = ${JSON.stringify(item.steps.map((s) => s.code))};
    const ANALYTICS_CFG = ${JSON.stringify(SITE_CONFIG.analytics || {})};

    function copyStr(text, btn, okLabel) {
      function done() {
        const old = btn.textContent;
        btn.textContent = okLabel;
        btn.classList.add("copied");
        setTimeout(() => { btn.textContent = old; btn.classList.remove("copied"); }, 1600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => fallback(text, done));
      } else { fallback(text, done); }
    }
    function fallback(text, cb) {
      const ta = document.createElement("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.left = "-9999px";
      document.body.appendChild(ta); ta.select();
      try { document.execCommand("copy"); cb(); } catch (e) {}
      document.body.removeChild(ta);
    }

    document.querySelectorAll(".copy-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.getAttribute("data-step-idx"), 10);
        if (STEPS_CODE[idx] !== undefined) copyStr(STEPS_CODE[idx], btn, "已复制 ✓");
      });
    });

    const copyUrlBtn = document.getElementById("copyPageUrlBtn");
    if (copyUrlBtn) {
      copyUrlBtn.addEventListener("click", () => copyStr(window.location.href, copyUrlBtn, "已复制链接 ✓"));
    }

    const zoomBtn = document.getElementById("zoomBtn");
    const lb = document.getElementById("lightbox");
    if (zoomBtn && lb) {
      zoomBtn.addEventListener("click", () => {
        document.getElementById("lbImg").src = zoomBtn.getAttribute("data-src");
        document.getElementById("lbCap").textContent = zoomBtn.getAttribute("data-cap");
        lb.classList.add("open");
      });
      document.getElementById("lbClose").addEventListener("click", () => lb.classList.remove("open"));
      lb.addEventListener("click", (e) => { if (e.target === lb) lb.classList.remove("open"); });
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") lb.classList.remove("open"); });
    }

    if (ANALYTICS_CFG.cfBeaconToken && ANALYTICS_CFG.cfBeaconToken.trim()) {
      const s = document.createElement("script");
      s.defer = true; s.src = "https://static.cloudflareinsights.com/beacon.min.js";
      s.setAttribute("data-cf-beacon", JSON.stringify({ token: ANALYTICS_CFG.cfBeaconToken.trim() }));
      document.head.appendChild(s);
    }
  </script>
</body>
</html>
`;
}

for (let i = 0; i < FIXES_DATA.length; i++) {
  const item = FIXES_DATA[i];
  const outPath = path.join(fixesDir, `fix-${item.id}.html`);
  fs.writeFileSync(outPath, renderFixPage(item, i, FIXES_DATA), "utf-8");
}

// Update site/sitemap.xml (Cloudflare Pages clean URLs without .html to eliminate HTTP 308 redirects)
const baseUrl = SITE_CONFIG.siteUrl.replace(/\/+$/, "");
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${baseUrl}/</loc>
    <lastmod>${todayIso}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
  </url>
  <url>
    <loc>${baseUrl}/tools</loc>
    <lastmod>${todayIso}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
  </url>
  <url>
    <loc>${baseUrl}/remote</loc>
    <lastmod>${todayIso}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.8</priority>
  </url>
  <url>
    <loc>${baseUrl}/llms.txt</loc>
    <lastmod>${todayIso}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.5</priority>
  </url>
${FIXES_DATA.map((item) => `  <url>
    <loc>${baseUrl}/fixes/fix-${item.id}</loc>
    <lastmod>${todayIso}</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.85</priority>
  </url>`).join("\n")}
</urlset>
`;
fs.writeFileSync(path.join(siteDir, "sitemap.xml"), sitemapXml, "utf-8");

// Update site/llms.txt with clean standalone URLs
const llmsTxt = `# Windows Local AI Fix (Windows 本地 AI 环境排错与工具箱)

> Free, open-source troubleshooting hub & safe diagnostic scripts for Windows 10/11 users running local AI models, ComfyUI, Wan2.2 comic videos, voice cloning, digital humans, and AI coding MCP tools.

- Site URL: ${baseUrl}/
- Creator Local Tools Store (Zero-Subscription): ${baseUrl}/tools
- VRAM Calculator & Auto-Diagnoser: ${baseUrl}/#smart-tools
- Remote 1v1 Setup & Diagnostics: ${baseUrl}/remote
- GitHub Repository: ${SITE_CONFIG.githubRepo}
- GitHub Issues Archive: ${SITE_CONFIG.githubRepo}/issues

## Free Safe Diagnostic Scripts (UTF-8, CRLF, zero wmic, zero destructive ops)

- [check-ai-env.bat](${baseUrl}/downloads/check-ai-env.bat): Read-only environment check for NVIDIA GPU/driver/VRAM, CUDA, Python, Git, Ollama, \`OLLAMA_MODELS\`, C: drive free space, plus a 1-line \`[AI-FIX-ENV]\` summary for web auto-diagnosis.
- [move-ollama-models.bat](${baseUrl}/downloads/move-ollama-models.bat): Safely copy Ollama models off C: drive via \`robocopy\` and set \`OLLAMA_MODELS\` without deleting source files.
- [set-pip-mirror.bat](${baseUrl}/downloads/set-pip-mirror.bat): Switch pip PyPI index between Tsinghua, Aliyun, and official default.

## ${FIXES_DATA.length} Troubleshooting Guides (Standalone SEO Pages)

${FIXES_DATA.map((item) => `- [fix-${item.id}](${baseUrl}/fixes/fix-${item.id}): [${item.category}] ${item.title}`).join("\n")}

## Service Scope & Refund Guarantee

- 1v1 safe visual remote troubleshooting via ToDesk / Sunlogin (A: ¥49, B: ¥88, C: ¥149; optional 30-day care +¥39, annual inspection ¥199/yr).
- Pre-check screening before payment; 100% full refund if accepted hardware fails to complete the first test chat/image/video/MCP green status.

## Zero-Subscription Creator Local Tools (${baseUrl}/tools)

- Dual-Platform Layout & Card Generator (¥9.9 one-time / ¥39.9 Pro): Offline single-file HTML editor for WeChat Official Account rich text + Xiaohongshu 1080x1440 3:4 cards, with anti-AI-slop prompt templates.
- Media Toolkit 8-in-1 Local Suite (¥29.9): Bundled FFmpeg Windows toolkit for 12-platform trend radar, free Edge-TTS voiceover + SRT, automatic silence cut, 9:16 blur reframe, local Faster-Whisper transcription, and Rembg background removal.
- Solopreneur All-in-One Creator Bundle (¥99): Full tools buyout + agent skills + ongoing Quark Drive update folder + ¥20 remote-fix coupon.
`;
fs.writeFileSync(path.join(siteDir, "llms.txt"), llmsTxt, "utf-8");

// Ensure static pre-rendered cards in site/index.html carry clean standalone page links (zero .html 308 redirects)
const totalCount = FIXES_DATA.length;
const updatedIndex = indexHtml
  .replace(
    /<div class="fix-body-actions"><button type="button" class="link-copy-btn" data-share-id="(\d{2})">复制本条直达链接 \(#fix-\1\)<\/button><\/div>/g,
    '<div class="fix-body-actions"><a class="link-copy-btn" href="/fixes/fix-$1">打开独立详情页 &rarr;</a><button type="button" class="link-copy-btn" data-share-id="$1">复制本条直达链接 (#fix-$1)</button></div>'
  )
  .replace(/href="\.\/fixes\/fix-(\d{2})\.html"/g, 'href="/fixes/fix-$1"')
  .replace(/href="\.\/tools\.html([^"]*)"/g, 'href="/tools$1"')
  .replace(/href="\.\/remote\.html([^"]*)"/g, 'href="/remote$1"')
  .replace(/serviceUrl:\s*"\.\/remote\.html"/g, 'serviceUrl: "/remote"')
  .replace(/href="\.\.?\/index\.html([^"]*)"/g, 'href="/$1"')
  .replace(/<a href="#fixes">\d+大报错<\/a>/g, `<a href="#fixes">${totalCount}大报错</a>`)
  .replace(/\d+ 大高频疑难/g, `${totalCount} 大高频疑难`)
  .replace(/<h2 class="section-title">\d+ 大高频报错实操排查库/g, `<h2 class="section-title">${totalCount} 大高频报错实操排查库`)
  .replace(/<span id="resultCount">共 \d+ 条方案<\/span>/g, `<span id="resultCount">共 ${totalCount} 条方案</span>`)
  .replace(/<div class="bento-val">\d+ ([篇张])<\/div>/g, `<div class="bento-val">${totalCount} $1</div>`)
  .replace(/\d+ 篇(带高清矢量图解|带高清图解|图文|全赛道图文排错|高清离线 PDF|离线 PDF)/g, `${totalCount} 篇$1`);
if (updatedIndex !== indexHtml) {
  fs.writeFileSync(indexPath, updatedIndex, "utf-8");
  console.log("Updated static card links & total counts in site/index.html");
}

console.log(`Generated ${FIXES_DATA.length} standalone fix pages in site/fixes/, updated sitemap.xml and llms.txt.`);
