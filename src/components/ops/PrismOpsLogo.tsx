import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function PrismOpsLogo({
  compact = false,
  size = "sm",
  asLink = true,
  className,
}: {
  compact?: boolean;
  size?: "sm" | "lg";
  asLink?: boolean;
  className?: string;
}) {
  const px = size === "lg" ? 44 : 28;
  const imgClass = size === "lg" ? "h-11 w-11" : "h-7 w-7";
  const textClass = size === "lg" ? "text-xl" : "text-sm";

  const content = (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <Image
        src="/prismx-logo.jpg"
        alt="PRISMX Logo"
        width={px}
        height={px}
        unoptimized
        priority
        className={cn(
          "shrink-0 rounded-full border border-neon/55 object-cover shadow-[0_0_14px_rgba(0,255,106,0.32)]",
          imgClass
        )}
      />
      {!compact && (
        <span className="flex items-center gap-1.5">
          <span className={cn("font-display font-bold tracking-[0.16em] text-white", textClass)}>
            PRISM<span className="text-neon">X</span>
          </span>
          <span className="rounded border border-neon/35 bg-neon/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neon">
            OPS
          </span>
        </span>
      )}
    </span>
  );

  if (!asLink) return content;

  return (
    <Link
      href="/"
      aria-label="PRISMX · OPS Overview"
      className="rounded-ops focus:outline-none focus-visible:ring-2 focus-visible:ring-neon"
    >
      {content}
    </Link>
  );
}
