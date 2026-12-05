import HelpMenu from '@/components/fileupload/HelpMenu';
import Navbar from '@/components/topbar/Navbar';

export default function Topbar() {
  return (
    <header className="flex items-center justify-between bg-gray-900 p-5">
      <Navbar />
      <HelpMenu />
    </header>
  );
}
