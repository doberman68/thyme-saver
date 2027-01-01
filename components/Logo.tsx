/** The mark is the app's plate: white enamel, cobalt rim, a sprig of thyme. */
export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/icons/icon.svg" alt="" width={36} height={36} className={className} />
  );
}
