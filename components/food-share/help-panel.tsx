"use client"

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { useLocale } from "@/contexts/locale-context"
import { ShieldCheck } from "lucide-react"

interface HelpPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function HelpPanel({ open, onOpenChange }: HelpPanelProps) {
  const { t } = useLocale()

  const faqItems = [
    { q: t("faq.q1"), a: t("faq.a1") },
    { q: t("faq.q2"), a: t("faq.a2") },
    { q: t("faq.q3"), a: t("faq.a3") },
    { q: t("faq.q4"), a: t("faq.a4") },
    { q: t("faq.q5"), a: t("faq.a5") },
    { q: t("faq.q6"), a: t("faq.a6") },
  ]

  const tips = [
    t("safety.tip1"),
    t("safety.tip2"),
    t("safety.tip3"),
    t("safety.tip4"),
  ]

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md overflow-y-auto p-0">
        <div className="h-full flex flex-col">
          <SheetHeader className="px-6 py-5 border-b border-border bg-gradient-to-r from-primary/10 to-transparent">
            <SheetTitle className="text-xl font-bold">{t("help.title")}</SheetTitle>
            <SheetDescription className="text-sm">{t("help.subtitle")}</SheetDescription>
          </SheetHeader>

          <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
            <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-primary mb-4 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-primary"></span>
                {t("faq.badge")}
              </h3>
              <Accordion type="single" collapsible className="w-full">
                {faqItems.map((item, i) => (
                  <AccordionItem key={i} value={`faq-${i}`} className="border-b border-border last:border-0">
                    <AccordionTrigger className="text-left text-sm font-medium py-3 hover:text-primary transition-colors">
                      {item.q}
                    </AccordionTrigger>
                    <AccordionContent className="text-sm text-muted-foreground pb-3">
                      {item.a}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>

            <section className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                  <ShieldCheck className="w-4 h-4 text-primary" />
                </div>
                <h3 className="text-sm font-semibold uppercase tracking-wide">
                  {t("safety.title")}
                </h3>
              </div>
              <ul className="space-y-3 text-sm text-muted-foreground">
                {tips.map((tip, i) => (
                  <li key={i} className="flex gap-3 items-start">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 flex-shrink-0"></span>
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-xl border border-primary/20 bg-primary/5 p-4 text-sm">
              <h3 className="font-semibold text-foreground mb-2 flex items-center gap-2">
                <span className="text-lg">🌱</span>
                {t("help.co2Title")}
              </h3>
              <p className="text-muted-foreground leading-relaxed">{t("help.co2Desc")}</p>
            </section>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
