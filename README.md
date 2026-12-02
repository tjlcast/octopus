# Octopus

<p align="center">
  <img src="web/public/logo.svg" width="112" height="112" alt="Octopus logo">
</p>

Octopus 是一个面向个人和小团队的 LLM API 聚合、协议转换与负载均衡服务。它将多个上游渠道组织为统一的“分组模型”，对外提供 OpenAI 兼容接口以及 Anthropic Messages 接口，并附带一个内嵌式 Web 管理台。

## 能做什么

- 管理 OpenAI Chat / Responses / Embeddings、Anthropic Messages、Gemini 和火山引擎等上游渠道。
- 一个渠道可配置多个 Base URL 和多个 Key：Base URL 按探测到的延迟择优；Key 优先使用累计费用较低且未被临时限流的项。
- 将 OpenAI Chat Completions、OpenAI Responses、Anthropic Messages 三种入站协议转换至适配的上游协议，并支持流式 SSE 响应。
- 以分组名作为对外模型名；一个分组可组合多个渠道模型，支持轮询、随机、故障转移和加权四种选择策略。
- 支持首 token 超时切换、按渠道/Key/模型维度的熔断与指数退避、以及可选的会话保持。
- 提供 API Key 的启停、到期时间、费用上限与允许模型限制；记录请求、Token、费用、渠道和 Key 维度统计。
- 支持按 IP 或请求体关键字的规则快速拒绝中继请求。
- 后台定时同步渠道模型、更新 Base URL 延迟、同步模型价格，并支持配置和业务数据的导入/导出。
- 数据库可使用 SQLite、MySQL 或 PostgreSQL；前端资源在生产构建时嵌入 Go 二进制。

## 架构与技术栈

```
客户端 / SDK
  ├─ OpenAI:    /v1/chat/completions、/v1/responses、/v1/embeddings、/v1/models
  └─ Anthropic: /v1/messages（使用 x-api-key）
          │
          ▼
  Gin 中继 → 鉴权 / 流控 → 分组与负载均衡 → 协议转换 → 上游渠道
          │                                      │
          └──────────── GORM ─── SQLite / MySQL / PostgreSQL
```

- 后端：Go 1.24.4、Gin、Cobra、Viper、GORM、Zap。
- 前端：Next.js 16（静态导出）、React 19、TypeScript、Tailwind CSS、TanStack Query。
- 构建：pnpm；Docker；前端产物从 `web/out` 移入 `static/out` 后由 `go:embed` 打包。

## 快速开始

### Docker

持久化 `data` 目录，否则重建容器后配置与 SQLite 数据会丢失：

```bash
docker run -d --name octopus \
  --restart unless-stopped \
  -p 8080:8080 \
  -v /path/to/octopus-data:/app/data \
  bestrui/octopus
```

仓库自带的 `docker-compose.yml` 也可直接使用。请先将其中的 `/path/to/data` 修改为宿主机真实目录：

```bash
docker compose up -d
```

启动后访问 `http://127.0.0.1:8080`。首次启动会创建 `admin / admin` 管理员账户；请立即在管理台修改用户名和密码。

### 下载二进制

从项目 Release 下载对应平台的文件后运行：

```bash
./octopus start
```

可用 `--config` 指定配置文件：

```bash
./octopus start --config /etc/octopus/config.json
```

### 从源码运行

要求：Go 1.24.4、Node.js 18+、pnpm。生产模式必须先构建前端，因为后端会嵌入 `static/out`。

```bash
git clone https://github.com/tjlcast/octopus.git
cd octopus
cd web
pnpm install --frozen-lockfile
pnpm run build
cd ..
Move-Item web/out static/out     # PowerShell
# Linux/macOS: mv web/out static/out
go run . start
```

前后端联调时，在两个终端分别运行：

```bash
# 终端 1：后端
go run . start

# 终端 2：前端（Next 开发服务器会将 /api/* 转发给该地址）
cd web
$env:OCTOPUS_API_BASE_URL = 'http://127.0.0.1:8080' # PowerShell；不设置时默认为 http://localhost:8080
pnpm install --frozen-lockfile
pnpm dev
```

开发管理台地址为 `http://localhost:3000`。

### 本地构建镜像

脚本会安装前端依赖、生成静态资源、交叉编译 Go 服务并构建镜像：

```powershell
.\scripts\build-docker.ps1
```

```bash
./scripts/build-docker.sh
```

默认镜像名为 `jialtang/octopus:latest`、目标平台为 `linux/amd64`；可通过脚本参数（PowerShell）或同名环境变量（Bash）调整。`-ExportImage` / `EXPORT_IMAGE=true` 会导出压缩镜像包。

## 初始配置

未传入 `--config` 时，程序读取 `data/config.json`；该文件不存在时会自动创建。完整默认配置如下：

```json
{
  "server": { "host": "0.0.0.0", "port": 8080 },
  "database": { "type": "sqlite", "path": "data/data.db" },
  "log": { "level": "info" }
}
```

| 配置项 | 默认值 | 说明 |
| --- | --- | --- |
| `server.host` | `0.0.0.0` | HTTP 监听地址 |
| `server.port` | `8080` | HTTP 监听端口 |
| `database.type` | `sqlite` | `sqlite`、`mysql` 或 `postgres` |
| `database.path` | `data/data.db` | SQLite 路径，或 MySQL / PostgreSQL 连接串 |
| `log.level` | `info` | 日志级别 |

MySQL 示例：`root:password@tcp(127.0.0.1:3306)/octopus`。PostgreSQL 示例：`postgresql://user:password@localhost:5432/octopus?sslmode=disable`。使用外部数据库前需自行创建数据库，表结构会由应用迁移。

Viper 支持以下环境变量覆盖：

| 环境变量 | 用途 |
| --- | --- |
| `OCTOPUS_SERVER_HOST`、`OCTOPUS_SERVER_PORT` | 覆盖监听地址与端口 |
| `OCTOPUS_DATABASE_TYPE`、`OCTOPUS_DATABASE_PATH` | 覆盖数据库类型与连接信息 |
| `OCTOPUS_LOG_LEVEL` | 覆盖日志级别 |
| `OCTOPUS_DEBUG=true` | 启用 Gin 调试模式及请求日志 |
| `OCTOPUS_API_BASE_URL` | 仅供 Next.js 开发服务器的 `/api/*` 代理目标使用 |
| `OCTOPUS_RELAY_MAX_SSE_EVENT_SIZE` | 单个 SSE 事件最大字节数，默认 `33554432`（32 MiB） |
| `OCTOPUS_GITHUB_PAT` | 查询最新版本时可选，用于提高 GitHub API 限额 |

## 管理与调用流程

1. 登录管理台，创建一个或多个渠道，填写渠道类型、Base URL、上游 Key 及可用模型；渠道可选自动同步模型、自动分组、参数覆写、自定义请求头和代理。
2. 创建分组。分组名称就是客户端请求中的 `model`；为分组添加“渠道 + 上游模型”条目，选择负载策略、优先级或权重。
3. 创建对外 API Key。可限制 Key 可用的分组模型、设置过期时间和最大费用。
4. 使用该 API Key 请求 Octopus。若分组内一个候选失败且尚未向客户端写入流式内容，服务会尝试下一个候选。

负载策略如下：

| 策略 | 行为 |
| --- | --- |
| 轮询 | 从上次位置起依次尝试所有候选 |
| 随机 | 随机打乱候选后依次尝试 |
| 故障转移 | 按 `priority` 升序优先，失败再降级 |
| 加权 | 按 `weight` 生成带权随机候选顺序 |

系统设置还可控制全局代理、CORS 白名单、统计落库周期、模型价格更新周期、渠道模型同步周期、中继日志保留时间及熔断阈值/冷却时间。统计会先保存在内存中并按周期写库，因此请使用 `Ctrl+C` 或 `SIGTERM` 正常关闭服务，避免强制终止导致尚未落库的统计丢失。

## 对外 API

通常应为所有中继请求携带 API Key：OpenAI 兼容请求用 `Authorization: Bearer <key>`；Anthropic 请求用 `x-api-key: <key>`。若未携带 Key，服务会尝试使用名称为 `default` 的已存在 Key；生产环境不建议依赖此行为。`/v1/models` 会按 Key 的允许模型过滤返回结果。

| 方法 | 路径 | 入站协议 |
| --- | --- | --- |
| `GET` | `/v1/models` | OpenAI；携带 `x-api-key` 时返回 Anthropic 风格模型列表 |
| `POST` | `/v1/chat/completions` | OpenAI Chat Completions |
| `POST` | `/v1/responses` | OpenAI Responses |
| `POST` | `/v1/embeddings` | OpenAI Embeddings |
| `POST` | `/v1/messages` | Anthropic Messages |

OpenAI Python SDK 示例（将 `your-group-name` 替换为分组名称）：

```python
from openai import OpenAI

client = OpenAI(
    base_url="http://127.0.0.1:8080/v1",
    api_key="你的 Octopus API Key",
)

result = client.chat.completions.create(
    model="your-group-name",
    messages=[{"role": "user", "content": "Hello"}],
)
print(result.choices[0].message.content)
```

## 目录说明

```text
.
├── cmd/              Cobra 命令（当前提供 start）
├── internal/
│   ├── conf/         配置、版本与运行模式
│   ├── db/           GORM 初始化与迁移
│   ├── model/        数据模型
│   ├── op/           业务操作、缓存、统计和备份
│   ├── relay/        中继、指标、熔断与负载均衡
│   ├── server/       Gin 路由、处理器、鉴权和中间件
│   ├── task/         周期任务
│   └── transformer/  入站/出站协议转换器
├── static/           编译时嵌入的前端静态资源（`out/` 为构建产物）
├── web/              Next.js 管理台
├── scripts/          二进制与 Docker 构建、部署辅助脚本
├── docker-compose.yml
└── main.go
```

## 许可与致谢

本项目采用 [GNU AGPL-3.0-or-later](LICENSE) 许可。协议转换模块参考 [looplj/axonhub](https://github.com/looplj/axonhub)；模型价格数据来自 [sst/models.dev](https://github.com/sst/models.dev)。
