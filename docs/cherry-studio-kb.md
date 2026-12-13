# Cherry Studio + Ollama 本地知识库 Windows 高频报错排错指南

本文档覆盖 Cherry Studio 对接本地/局域网 Ollama 的 `Connection Refused` 报错，以及普通电脑搭建本地知识库时的 Embedding 嵌入模型报错与向量维度不匹配排查。

---

<a id="cherrystudio-ollama-host"></a>
## 9. [Cherry Studio] 接入本地 Ollama 报错 Connection Refused / 局域网无法访问（OLLAMA_HOST=0.0.0.0 配置）

![Cherry Studio 接入本地与局域网 Ollama 网络拓扑图](../site/images/fix-09-cherry-ollama-host.svg)

### 触发症状
- 在 Cherry Studio 设置 Ollama 提供商并点击「检查 / 管理模型」时失败，弹出以下原始英文报错：
  - `Error: connect ECONNREFUSED 127.0.0.1:11434`
  - `fetch failed` / `Network Error` / `TypeError: Failed to fetch`
- 本机访问正常，但局域网内另一台电脑/手机的 Cherry Studio 填 `http://192.168.x.x:11434` 完全连不上。

### 核心原因
1. **服务未启动或端口未监听**：Ollama 桌面后台未运行，`11434` 端口处于关闭状态。
2. **默认仅绑定本机回环地址**：Ollama 默认只监听 `127.0.0.1:11434`，拒绝一切局域网 IP 访问；且桌面应用/跨域客户端请求可能需要放行 `OLLAMA_ORIGINS`。
3. **Windows 防火墙拦截**：即使改了 `OLLAMA_HOST=0.0.0.0`，Windows Defender 防火墙默认阻止外部设备访问 TCP `11434` 端口。
4. **API 地址多填了 `/v1` 或遗漏协议头**：Cherry Studio 的 Ollama 专用渠道默认填 `http://127.0.0.1:11434`（切勿重复拼接 `/api/chat`）。

### 分步解决命令（可直接复制）

**步骤 1：验证本机 Ollama 端口是否存活**
```powershell
Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags"
```
若报错无法连接，请先从开始菜单启动 Ollama 客户端。

**步骤 2：配置 `OLLAMA_HOST=0.0.0.0` 与跨域允许变量（如需局域网访问或解决跨域拦截）**
先彻底退出右下角托盘中的 Ollama，然后在 PowerShell 执行：
```powershell
setx OLLAMA_HOST "0.0.0.0:11434"
setx OLLAMA_ORIGINS "*"
```
> 安全提示：仅建议在家庭/公司可信内网开启 `0.0.0.0`，切勿将未鉴权的 `11434` 端口直接映射到公网。

**步骤 3：放行 Windows 防火墙 TCP 11434 入站端口（需“以管理员身份运行” PowerShell）**
```powershell
New-NetFirewallRule -DisplayName "Ollama Local LAN 11434" -Direction Inbound -Protocol TCP -LocalPort 11434 -Action Allow -Profile Private
```

**步骤 4：重启 Ollama 客户端并核对 Cherry Studio 地址**
- 本机连接填：`http://127.0.0.1:11434`
- 局域网其他设备填：`http://<主机内网IP>:11434`（在主机用 `ipconfig` 查看 IPv4 地址）

### 验证成功标准
1. 在 PowerShell 运行监听检测，能看到 `0.0.0.0:11434` 处于 `Listen` 状态：
   ```powershell
   Get-NetTCPConnection -LocalPort 11434 -State Listen | Select-Object LocalAddress, LocalPort, State
   ```
2. 浏览器访问 `http://127.0.0.1:11434`（或局域网 IP）页面显示 `Ollama is running`。
3. Cherry Studio 中点击「检查」提示连接成功，点击「管理」可列出全部已拉取的本地模型。

---

<a id="cherrystudio-embedding-dim"></a>
## 10. [本地知识库] 普通电脑用 Cherry Studio + Ollama 搭本地知识库，嵌入模型（Embedding）报错与维度不匹配排查

![Cherry Studio 与 Ollama 本地知识库 Embedding 维度匹配避坑图](../site/images/fix-10-embedding-dim.svg)

### 触发症状
- 在 Cherry Studio 新建知识库上传 PDF / Markdown / Word 文档进行向量化时失败（出现红色感叹号或卡死），常见报错包括：
  - `does not support embeddings` / `model "qwen2.5:7b" does not support embeddings`
  - `dimension mismatch` / `InvalidDimensionException: Embedding dimension 768 does not match collection dimensionality 1024`
  - `context length exceeded` / `input length exceeds the context length`
  - 普通轻薄本/无独显电脑切片卡死、内存飙满。

### 核心原因
1. **选错了模型类型**：把对话模型（如 `deepseek-r1`、`qwen2.5`）当成了嵌入模型（Embedding Model）；知识库向量化**必须使用专用的 Embedding 模型**（如 `bge-m3` 或 `nomic-embed-text`）。
2. **中途更换 Embedding 模型导致维度不匹配**：例如建库时用的是 `nomic-embed-text`（768 维），后来改成 `bge-m3`（1024 维）却继续往同一个旧知识库追加文档，向量数据库就会报 `dimension mismatch`。
3. **单段文本超出 Embedding 模型上下文上限**：`nomic-embed-text` 或早期小模型对单块长文本较敏感，切片（Chunk Size）设太大就会触发 `context length exceeded`。

### 分步解决命令（可直接复制）

**步骤 1：使用 Ollama 拉取专用中英文双语 Embedding 模型（推荐首选 `bge-m3`，低配电脑可用 `nomic-embed-text`）**
```powershell
ollama pull bge-m3
```
*8GB 内存轻薄本备选（体积仅约 274MB，速度极快）：*
```powershell
ollama pull nomic-embed-text
```

**步骤 2：用 1 条 PowerShell 命令直接测试 Ollama Embedding 接口是否真正可用，并查看其向量维度**
```powershell
$body = @{ model = "bge-m3"; input = "Windows 本地知识库测试文本" } | ConvertTo-Json
$res = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/embed" -Method Post -Body $body -ContentType "application/json; charset=utf-8"
Write-Host "Embedding 成功！返回向量维度:" $res.embeddings[0].Count
```

**步骤 3：Cherry Studio 知识库正确配置规范（解决维度不匹配与截断报错）**
1. 在 Cherry Studio →「模型服务」→「Ollama」→「管理」中，勾选添加 `bge-m3`，确认其右侧标签为 **嵌入（Embedding）**。
2. **如果已发生维度不匹配（`dimension mismatch`）**：新建一个干净的知识库，在创建时就固定选择 `bge-m3`（后续切勿中途更换该库的嵌入模型），再重新导入文档。
3. **切片参数推荐（普通电脑稳妥值）**：
   - 分段大小（Chunk Size）：`500 ~ 800` 字符（不要超过 `1000`）
   - 分段重叠（Chunk Overlap）：`80 ~ 120` 字符
   - 扫描版图片 PDF 无法直接提取纯文本，需先转为可复制文字的 PDF/Markdown 再导入。

### 验证成功标准
1. 步骤 2 的 API 测试清晰返回：`Embedding 成功！返回向量维度: 1024`（若测试 `nomic-embed-text` 则返回 `768`）。
2. 在 Cherry Studio 知识库中上传一篇测试文档，状态由转圈变为绿色勾（已完成向量化）。
3. 点击知识库右侧「搜索测试」，输入文档中的关键词能召回对应原文片段，且对话时勾选该知识库能准确引用文档内容回答。
