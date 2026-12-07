'use client';

import HelpMenu from '@/components/fileupload/HelpMenu';
import Navbar from '@/components/topbar/Navbar';
import { usePathname } from 'next/navigation';

export default function Topbar() {
  const pathname = usePathname();

  return (
    <header className="flex items-center justify-between bg-gray-900 p-5">
      <Navbar />
      {pathname !== '/' && <HelpMenu />}
    </header>
  );
}
