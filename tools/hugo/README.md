# Hugo 0.166.0

项目随附 Hugo 标准版的 Linux 和 Windows x86-64 可执行程序。两者取自同一版的官方发行包。分发许可见 [LICENSE](LICENSE)。构建脚本按操作系统选用本目录的程序，构建和阅读均可离线完成。

| 官方发行包 | 官方压缩包 SHA-256 |
| --- | --- |
| [Linux amd64](https://github.com/gohugoio/hugo/releases/download/v0.166.0/hugo_0.166.0_linux-amd64.tar.gz) | `45228f5a52eb118b0ca168068f01d7df0447314a24056f1d29667ed9fc368308` |
| [Windows amd64](https://github.com/gohugoio/hugo/releases/download/v0.166.0/hugo_0.166.0_windows-amd64.zip) | `e572364734bd5ead5f8c38d4ac99ea30d3deface89d0a47528aabcdec6800725` |

解包后的程序有单独的校验值。在本目录中，Linux 可运行 `sha256sum -c SHA256SUMS`，PowerShell 可用 `Get-FileHash windows-amd64/hugo.exe,linux-amd64/hugo` 与 [SHA256SUMS](SHA256SUMS) 对照。[官方发行记录](https://github.com/gohugoio/hugo/releases/expanded_assets/v0.166.0)
