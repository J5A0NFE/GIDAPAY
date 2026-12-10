/**
 * Mesajlar sayfasına bağlantı. `withUserId` verilmezse o ilanın tüm
 * sohbetleri listelenir (ilan sahibinin gelen kutusu).
 */
export function chatHref(listingId: string, withUserId?: string | null): string {
  const q = new URLSearchParams({ listing: listingId })
  if (withUserId) q.set("with", withUserId)
  return `/mesajlar?${q.toString()}`
}
