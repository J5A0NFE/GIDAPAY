import { defineConfig, globalIgnores } from "eslint/config"
import nextVitals from "eslint-config-next/core-web-vitals"
import nextTs from "eslint-config-next/typescript"

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // React Compiler kuralı: effect içinde setState. Mevcut kodda veri yükleme
      // ve localStorage okuma için yaygın kullanılan, çalışan bir kalıp; hepsini
      // yeniden yazmak Faz 0 kapsamı dışında. Hata yerine uyarı olarak izlenir.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  globalIgnores([".next/**", "node_modules/**", "next-env.d.ts", "components/ui/**"]),
])
