import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "Amplify · qRT-PCR 实验工作台",
  description: "从 RNA 抽提到上机结果的个人私有实验记录工作台",
};
export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
