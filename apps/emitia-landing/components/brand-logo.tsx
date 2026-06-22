import Link from 'next/link';

type BrandLogoProps = {
  variant?: 'default' | 'white' | 'icon';
  size?: 'sm' | 'md' | 'lg';
  href?: string;
  className?: string;
};

const sizes = { sm: 'text-lg', md: 'text-xl', lg: 'text-2xl' } as const;

export function BrandLogo({
  variant = 'default',
  size = 'md',
  href = '/',
  className = '',
}: BrandLogoProps) {
  const color = variant === 'white' ? 'text-white' : 'text-blue-600';
  const label = (
    <span className={`font-bold tracking-tight ${sizes[size]} ${color} ${className}`}>
      EMITIA
    </span>
  );

  if (!href) return label;
  return (
    <Link href={href} className="inline-flex shrink-0 items-center" aria-label="EMITIA — Inicio">
      {label}
    </Link>
  );
}
