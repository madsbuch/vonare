export function Spinner({ className = "" }: { className?: string }) {
  return (
    <div
      className={`animate-spin inline-block w-6 h-6 border-2 border-zinc-400 border-t-transparent rounded-full ${className}`}
    />
  );
}
