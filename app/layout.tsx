import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Lịch cá nhân",
  description: "Lịch cá nhân tối giản để theo dõi hôm nay và những ngày sắp tới.",
  icons: { icon: "/calendar.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="vi"><body>{children}</body></html>;
}
