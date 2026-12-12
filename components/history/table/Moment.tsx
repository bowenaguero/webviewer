/** A formatted timestamp with the date dimmed, the clock bright and the zone quiet, so rows scan by time of day. */
export default function Moment({ value }: { value: string }) {
  const [date, clock, ...zone] = value.split(' ');
  if (!date || !clock) return <span className="text-gray-300">{value}</span>;
  return (
    <>
      <span className="text-gray-400">{date}</span> <span className="text-gray-200">{clock}</span>
      {zone.length > 0 && <span className="text-gray-500"> {zone.join(' ')}</span>}
    </>
  );
}
