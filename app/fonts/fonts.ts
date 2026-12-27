import localFont from "next/font/local";

// 中文走系统字体。next/font 静态分析 fallback 数组，保留直接量。
export const displayFont = localFont({
  src: "./SpaceGrotesk-Variable.woff2",
  variable: "--font-soj-display",
  preload: false,
  weight: "300 700",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "sans-serif"],
});

export const sansFont = localFont({
  src: "./IBMPlexSans-Variable.woff2",
  variable: "--font-soj-sans",
  weight: "100 700",
  display: "swap",
  fallback: ["ui-sans-serif", "system-ui", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "sans-serif"],
});

export const monoFont = localFont({
  src: "./JetBrainsMono-Variable.woff2",
  variable: "--font-soj-mono",
  weight: "100 800",
  display: "swap",
  fallback: ["ui-monospace", "SFMono-Regular", "SF Mono", "Menlo", "monospace"],
});

export const brandFont = localFont({
  src: "./Unbounded-Variable.woff2",
  variable: "--font-soj-brand",
  weight: "200 900",
  display: "swap",
  fallback: ["system-ui", "sans-serif"],
});
