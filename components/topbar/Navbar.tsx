import Image from 'next/image';
import Link from 'next/link';

export default function Navbar() {
  return (
    <nav>
      <Link
        href="/"
        className="-m-2 inline-block rounded-md p-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-300"
      >
        <Image src="/backtrack-logo.svg" alt="Home" width={30} height={30} />
      </Link>
    </nav>
  );
}
