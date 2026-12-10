/**
 * Unvan (nick tag) tanımları. Koşullar veritabanındaki award_badges
 * fonksiyonunda uygulanır; burada yalnızca gösterim sırası ve ikonlar var.
 * Unvanlar tamamlanmış işlemlerden otomatik kazanılır ve kalıcıdır.
 */
export const BADGES = [
  { key: "first_donation", icon: "🎁" },
  { key: "philanthropist", icon: "💚" },
  { key: "food_rescuer", icon: "🥕" },
  { key: "neighborhood_hero", icon: "🏘️" },
  { key: "trusted_user", icon: "🛡️" },
] as const

export type BadgeKey = (typeof BADGES)[number]["key"]
