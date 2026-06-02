import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dodecagon — 군중 흐름 스튜디오",
  description:
    "복셀 기반 군중 흐름 스튜디오: 실시간 경로 탐색, 혼잡 복셀, AI 군중 개입으로 전시장 방문객의 이동을 시뮬레이션합니다.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ko" data-direction="light">
      <body>{children}</body>
    </html>
  );
}
