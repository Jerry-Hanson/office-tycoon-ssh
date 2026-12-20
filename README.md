# Office Tycoon + SSH

![Office Tycoon + SSH · 本地与远程 Agent 的像素办公室](docs/cyber-cover.png)

在 [Orca](https://github.com/stablyai/orca) 里，本地的 Agent 在写代码，SSH 服务器上的 Agent 在跑实验。打开侧栏就能看到谁在忙、谁需要你，以及谁已经拿着报告在**交作业区**等你。

**双击工位上的小人，直达对应会话。** 从 Orca 切换会话，办公室里对应的小人也会亮起来。

| SSH 工位 · 后台命令变成助手 | 交作业区 · 看完再去休息 |
| :---: | :---: |
| ![切换本地和 SSH 会话时，工位高亮跟随变化，紫色助手随后台命令出现和消失](docs/ssh-office.gif) | ![训练任务完成后，Agent 传送到交作业区，打开报告后留在队中，切走才离开](docs/review-queue.gif) |

<sub>两段动图均由当前版本的面板渲染，使用模拟项目和会话。</sub>

## 在办公室里看进度

**看工位。** 青色气泡显示主 Agent 正在做什么。Orca 报告 SSH 后台命令仍在运行时，紫色助手会全息传送到工位旁。命令结束，助手随即消散。助手代表这条后台命令，插件不会额外启动模型。

**收作业。** 任务完成后，小人拿着报告按完成时间排队。悬停查看主机和完整会话名，单击打开会话。阅读时小人留在队里，等你切走才传送到休息区。接到新任务，它会直接回工位。

**换个视角。** 选 `Loft` 和 `Cyber` 就能看到上图的轨道空间站、霓虹工位和全息传送。喜欢俯视布局可以切到 `Brick`，也可以用 `Day` 切回日间配色。

## 安装

需要 Orca 1.4.246 或更高版本、Git，以及可在终端调用的 `orca` 命令。使用远程工位前，先在 Orca 中配对 SSH 环境。

```sh
git clone https://github.com/Jerry-Hanson/office-tycoon-ssh.git
cd office-tycoon-ssh
orca plugin install . --json
```

如果收到 `approval_required`，请核对来源和权限，再执行 Orca 返回的确认命令。安装完成后打开右侧面板。

```sh
orca plugin open local.office-tycoon-ssh --panel office --json
```

<details>
<summary>数据来源与权限</summary>

插件使用 `trusted-worker`，在当前用户权限下运行 Node.js 工作进程。它通过 Orca CLI 读取工作区、会话状态和已配对的 SSH 环境，通过 Orca 的运行时接口定位和打开会话。

面板只展示 Orca 能追踪的后台任务。在服务器上另行启动、没有归属到 Orca 会话的进程不会生成助手。交作业区在本地记录已查看的会话标识和完成时间，不把消息正文写入已读记录。

</details>

<details>
<summary>开发与验证</summary>

```sh
orca plugin validate . --json
orca plugin check . --json
orca plugin test . --json
```

| 文件 | 负责的功能 |
| --- | --- |
| [worker.ts](src/worker.ts) · [navigation.ts](src/navigation.ts) | 合并本地与远端状态，定位并打开会话 |
| [panel.js](src/panel.js) · [loft.js](src/loft.js) · [sprites.js](src/sprites.js) | 布局、人物、工位和交互 |
| [hologram.js](src/hologram.js) · [reviews.js](src/reviews.js) | 全息传送和交作业队列 |

</details>

## 来源与许可

本项目是 [Jerry-Hanson](https://github.com/Jerry-Hanson) 基于 Palu Labs 的 [Office Tycoon for Orca](https://github.com/palulabs/orca-tycoon) 0.2.14 改写的社区版本，沿用 [MIT 许可](LICENSE)，与 Orca 和 Stably 无官方隶属关系。

保留了原作里的办公室小狗 Palú，纪念那只给 Palu Labs 带来名字的比熊犬（2003–2018）。
