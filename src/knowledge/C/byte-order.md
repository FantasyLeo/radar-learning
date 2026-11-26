+++
title = "字节序"
english = "Byte order · endianness"
synonyms = ["端序"]
abstract = "字节序规定一个多字节字段在文件或链路上先放哪个字节。解释二进制读数还要独立确定字段宽度、符号、打包方式及通道次序。"
example = "读到字节 01 02，按大端无符号整数得到 258，按小端得到 513。这两个值都合法，要靠格式约定或已知输入来判别。"
+++

## 用四个字节同时检验端序、符号和通道顺序

设一个复数由两个有符号 16 位整数构成，顺序为 I 后 Q，文件按小端连续存储，无头部或填充。读取十六进制字节 E8 03 18 FC，第一对给出 I=1000。第二对作为无符号数是 64536，最高位为 1，按补码减去 65536 得到 Q=−1000。首个相量应指向第四象限。

~~~python
import struct
sample = bytes.fromhex("e8 03 18 fc")
print(struct.unpack("<hh", sample))   # (1000, -1000)
print(struct.unpack(">hh", sample))   # (-6141, 6396)
~~~

## 从一个样本扩展到一帧

在上述格式下，每个复样本占 4 字节。一个 384 字节的纯载荷可包含 96 个复数。若文件带 16 字节帧头，要先扣除帧头再检查整除关系。整除只验证了长度相容；交换 I/Q 后长度仍正确，应同时检查已知测试相量的象限和序列方向。显式写入端序还能避免程序跟随主机本地格式。[Python struct 的端序、长度和对齐规则](https://docs.python.org/3/library/struct.html#byte-order-size-and-alignment)
