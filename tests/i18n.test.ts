import { describe, expect, it } from "vitest"
import fs from "node:fs"
import path from "node:path"
import { en } from "@/lib/i18n/en"
import { tr } from "@/lib/i18n/tr"

type Catalog = Record<string, Record<string, string> | string>

function keys(c: Catalog): string[] {
  return Object.entries(c).flatMap(([sec, v]) => (typeof v === "string" ? [sec] : Object.keys(v).map((k) => `${sec}.${k}`)))
}

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name)
    if (d.isDirectory()) return sourceFiles(p)
    return /\.(ts|tsx)$/.test(d.name) && !p.includes(`${path.sep}i18n${path.sep}`) ? [p] : []
  })
}

const root = path.join(__dirname, "..")
const code = ["app", "components", "contexts", "hooks", "lib"].flatMap((d) => sourceFiles(path.join(root, d)))
  .map((f) => fs.readFileSync(f, "utf8"))
  .join("\n")

describe("çeviriler", () => {
  it("Türkçe ve İngilizce aynı anahtarlara sahip", () => {
    expect(keys(tr as unknown as Catalog).sort()).toEqual(keys(en as unknown as Catalog).sort())
  })

  it("kodda kullanılan her sabit çeviri anahtarı mevcut", () => {
    const all = new Set(keys(en as unknown as Catalog))
    // t("bolum.anahtar") biçimindeki tüm sabit anahtarlar
    const used = [...code.matchAll(/\bt\(\s*"([a-zA-Z]+\.[a-zA-Z_]+)"/g)].map((m) => m[1])
    const missing = [...new Set(used)].filter((k) => !all.has(k))
    expect(missing).toEqual([])
  })
})
