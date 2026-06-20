"use client"

interface BrandLogoProps {
  className?: string
  accentClassName?: string
}

export function BrandLogo({
  className = "text-xl font-bold",
  accentClassName = "text-primary",
}: BrandLogoProps) {
  return (
    <span className={className}>
      Gıda<span className={accentClassName}>Pay</span>
    </span>
  )
}
