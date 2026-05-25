import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from "lucide-react"

function ColorSwatch({ name, value, cssVar }: { name: string; value: string; cssVar: string }) {
  return (
    <div className="flex flex-col gap-2">
      <div
        className="w-full h-16 rounded-lg border border-border"
        style={{ background: value }}
      />
      <div>
        <p className="text-sm font-medium text-foreground">{name}</p>
        <p className="text-xs text-muted-foreground font-mono">{cssVar}</p>
      </div>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-6">
      <h2 className="text-2xl font-bold text-foreground border-b border-border pb-3">{title}</h2>
      {children}
    </section>
  )
}

export default function StyleguidePage() {
  return (
    <div className="p-8 space-y-16 max-w-6xl">
      {/* Header */}
      <div>
        <h1 className="text-4xl font-bold text-foreground">Design Tokens</h1>
        <p className="text-lg text-muted-foreground mt-2">
          Umbler Editorial Engine design system — dark glassmorphism with blue accents.
        </p>
      </div>

      {/* ═══ COLOR PALETTE ═══ */}
      <Section title="Color Palette">
        {/* Core */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Core</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
            <ColorSwatch name="Background" value="#08080C" cssVar="--background" />
            <ColorSwatch name="Foreground" value="#F0F0F5" cssVar="--foreground" />
            <ColorSwatch name="Card" value="rgba(255,255,255,0.03)" cssVar="--card" />
            <ColorSwatch name="Popover" value="#0E1117" cssVar="--popover" />
            <ColorSwatch name="Sidebar" value="#0A0E14" cssVar="--sidebar" />
            <ColorSwatch name="Muted" value="rgba(255,255,255,0.04)" cssVar="--muted" />
          </div>
        </div>

        {/* Primary / Brand */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Primary Scale (Blue)</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-3">
            {[
              { name: "50", hex: "#EFF6FF" },
              { name: "100", hex: "#DBEAFE" },
              { name: "200", hex: "#BFDBFE" },
              { name: "300", hex: "#93BBFC" },
              { name: "400", hex: "#60A5FA" },
              { name: "500", hex: "#3B82F6" },
              { name: "600", hex: "#2563EB" },
              { name: "700", hex: "#1D4ED8" },
              { name: "800", hex: "#1E40AF" },
              { name: "900", hex: "#1E3A8A" },
            ].map((c) => (
              <div key={c.name} className="flex flex-col gap-1">
                <div className="h-12 rounded-md" style={{ background: c.hex }} />
                <p className="text-xs text-muted-foreground font-mono">{c.name}</p>
                <p className="text-xs text-muted-foreground font-mono">{c.hex}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Grey / Neutral */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Neutral Scale</h3>
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-3">
            {[
              { name: "50", hex: "#F8FAFC" },
              { name: "100", hex: "#F1F5F9" },
              { name: "200", hex: "#E2E8F0" },
              { name: "300", hex: "#CBD5E1" },
              { name: "400", hex: "#94A3B8" },
              { name: "500", hex: "#64748B" },
              { name: "600", hex: "#475569" },
              { name: "700", hex: "#334155" },
              { name: "800", hex: "#1E293B" },
              { name: "900", hex: "#0F172A" },
            ].map((c) => (
              <div key={c.name} className="flex flex-col gap-1">
                <div className="h-12 rounded-md border border-border" style={{ background: c.hex }} />
                <p className="text-xs text-muted-foreground font-mono">{c.name}</p>
                <p className="text-xs text-muted-foreground font-mono">{c.hex}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Semantic Colors */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Semantic Colors</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <ColorSwatch name="Success" value="#10B981" cssVar="--success" />
            <ColorSwatch name="Warning" value="#F59E0B" cssVar="--warning" />
            <ColorSwatch name="Error / Destructive" value="#FF6B6B" cssVar="--destructive" />
            <ColorSwatch name="Info" value="#3B82F6" cssVar="--info" />
          </div>
        </div>

        {/* Chart Colors */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Chart Colors</h3>
          <div className="grid grid-cols-5 gap-4">
            <ColorSwatch name="Chart 1" value="#3B82F6" cssVar="--chart-1" />
            <ColorSwatch name="Chart 2" value="#3B82F6" cssVar="--chart-2" />
            <ColorSwatch name="Chart 3" value="#A78BFA" cssVar="--chart-3" />
            <ColorSwatch name="Chart 4" value="#F59E0B" cssVar="--chart-4" />
            <ColorSwatch name="Chart 5" value="#F472B6" cssVar="--chart-5" />
          </div>
        </div>

        {/* Format Badge Colors */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Format Badge Colors</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { name: "How-to", fg: "#3B82F6", bg: "rgba(59,130,246,0.12)" },
              { name: "Opinion", fg: "#FF6B6B", bg: "rgba(255,107,107,0.12)" },
              { name: "Comparison", fg: "#2563EB", bg: "rgba(37,99,235,0.12)" },
              { name: "Listicle", fg: "#60A5FA", bg: "rgba(96,165,250,0.12)" },
              { name: "Glossary", fg: "#F59E0B", bg: "rgba(245,158,11,0.12)" },
              { name: "Checklist", fg: "#93BBFC", bg: "rgba(147,187,252,0.12)" },
            ].map((f) => (
              <div key={f.name} className="flex flex-col gap-2">
                <div
                  className="h-10 rounded-md flex items-center justify-center text-xs font-semibold"
                  style={{ background: f.bg, color: f.fg }}
                >
                  {f.name}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Section>

      {/* ═══ TYPOGRAPHY ═══ */}
      <Section title="Typography">
        <div className="space-y-6">
          <div>
            <p className="text-xs text-muted-foreground font-mono mb-2">font-family: DM Sans</p>
            <div className="space-y-4">
              <div>
                <p className="text-xs text-muted-foreground mb-1">Heading 1 — 36px / Bold</p>
                <p className="text-4xl font-bold">Make Things Simple!</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Heading 2 — 30px / Bold</p>
                <p className="text-3xl font-bold">Dashboard Overview</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Heading 3 — 24px / Semibold</p>
                <p className="text-2xl font-semibold">Today&apos;s Note</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Heading 4 — 20px / Semibold</p>
                <p className="text-xl font-semibold">My Files</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Body Large — 16px / Regular</p>
                <p className="text-base">Management and planning in a simple and attractive style will bring you success.</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Body — 14px / Regular</p>
                <p className="text-sm">Create a responsive design system for landing pages and projects, focusing on consistency, scalability, and reusable components.</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Caption — 12px / Regular</p>
                <p className="text-xs text-muted-foreground">08:00 AM - 10:00 AM  |  +4 People</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground mb-1">Monospace — DM Mono</p>
                <p className="font-mono text-sm">var(--primary): #3B82F6</p>
              </div>
            </div>
          </div>

          {/* Text hierarchy */}
          <div>
            <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Text Hierarchy</h3>
            <div className="space-y-3">
              <p style={{ color: "var(--text-primary)" }}>Primary text — #FFFFFF <span className="text-xs font-mono text-muted-foreground ml-2">--text-primary</span></p>
              <p style={{ color: "var(--text-secondary)" }}>Secondary text — 55% white <span className="text-xs font-mono text-muted-foreground ml-2">--text-secondary</span></p>
              <p style={{ color: "var(--text-tertiary)" }}>Tertiary text — 35% white <span className="text-xs font-mono text-muted-foreground ml-2">--text-tertiary</span></p>
              <p style={{ color: "var(--text-disabled)" }}>Disabled text — 18% white <span className="text-xs font-mono text-muted-foreground ml-2">--text-disabled</span></p>
              <p style={{ color: "var(--text-primary)" }}>Accent text — #3B82F6 <span className="text-xs font-mono text-muted-foreground ml-2">--text-primary</span></p>
            </div>
          </div>
        </div>
      </Section>

      {/* ═══ BORDER RADIUS ═══ */}
      <Section title="Border Radius">
        <div className="flex flex-wrap gap-6 items-end">
          {[
            { name: "SM", value: "8px", cssVar: "--radius-sm" },
            { name: "MD", value: "12px", cssVar: "--radius-md" },
            { name: "LG", value: "16px", cssVar: "--radius-lg" },
            { name: "XL", value: "20px", cssVar: "--radius-xl" },
            { name: "Pill", value: "999px", cssVar: "--radius-pill" },
          ].map((r) => (
            <div key={r.name} className="flex flex-col items-center gap-2">
              <div
                className="w-20 h-20 bg-primary/20 border border-primary/40"
                style={{ borderRadius: r.value }}
              />
              <p className="text-sm font-medium">{r.name}</p>
              <p className="text-xs text-muted-foreground font-mono">{r.value}</p>
            </div>
          ))}
        </div>
      </Section>

      {/* ═══ SHADOWS ═══ */}
      <Section title="Shadows">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="p-6 rounded-xl bg-card border border-border" style={{ boxShadow: "0 1px 3px rgba(0,0,0,0.3)" }}>
            <p className="text-sm font-medium">Card Shadow</p>
            <p className="text-xs text-muted-foreground font-mono mt-1">0 1px 3px rgba(0,0,0,0.3)</p>
          </div>
          <div className="p-6 rounded-xl bg-card border border-border" style={{ boxShadow: "0 0 80px rgba(59,130,246,0.08)" }}>
            <p className="text-sm font-medium">Card Glow</p>
            <p className="text-xs text-muted-foreground font-mono mt-1">0 0 80px rgba(59,130,246,0.05)</p>
          </div>
          <div className="p-6 rounded-xl bg-card border border-border" style={{ boxShadow: "0 8px 30px rgba(0,0,0,0.5)" }}>
            <p className="text-sm font-medium">Dropdown Shadow</p>
            <p className="text-xs text-muted-foreground font-mono mt-1">0 8px 30px rgba(0,0,0,0.5)</p>
          </div>
        </div>
      </Section>

      {/* ═══ GLASSMORPHISM ═══ */}
      <Section title="Glassmorphism Cards">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="glass-card p-6">
            <p className="text-sm font-semibold mb-1">Glass Card</p>
            <p className="text-xs text-muted-foreground">.glass-card — subtle border, transparent bg</p>
          </div>
          <div className="glass-card-glow p-6">
            <p className="text-sm font-semibold mb-1">Glass Card Glow</p>
            <p className="text-xs text-muted-foreground">.glass-card-glow — with blue glow shadow</p>
          </div>
          <div className="glass-card-elevated p-6">
            <p className="text-sm font-semibold mb-1">Glass Card Elevated</p>
            <p className="text-xs text-muted-foreground">.glass-card-elevated — backdrop blur</p>
          </div>
        </div>
      </Section>

      {/* ═══ COMPONENTS ═══ */}
      <Section title="Components">
        {/* Buttons */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Button</h3>
          <div className="flex flex-wrap gap-4 items-center">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="destructive">Destructive</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="link">Link</Button>
            <Button disabled>Disabled</Button>
          </div>
          <div className="flex flex-wrap gap-4 items-center mt-4">
            <Button size="sm">Small</Button>
            <Button size="default">Default</Button>
            <Button size="lg">Large</Button>
            <Button size="icon"><Info className="h-4 w-4" /></Button>
          </div>
          <div className="flex flex-wrap gap-4 items-center mt-4">
            <button className="btn-primary">Custom Primary</button>
            <button className="btn-secondary">Custom Secondary</button>
            <button className="btn-ghost">Custom Ghost</button>
          </div>
        </div>

        {/* Cards */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Card</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Meeting with Team</CardTitle>
                <CardDescription>Review the new website design with updated features</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">08:00 AM - 10:00 AM</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Design System</CardTitle>
                <CardDescription>Create a responsive design system for landing pages</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <div className="h-2 flex-1 rounded-full bg-muted overflow-hidden">
                    <div className="h-full w-[70%] rounded-full bg-primary" />
                  </div>
                  <span className="text-xs text-muted-foreground">70%</span>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Badges */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Badge</h3>
          <div className="flex flex-wrap gap-3">
            <Badge>Default</Badge>
            <Badge variant="secondary">Secondary</Badge>
            <Badge variant="destructive">Destructive</Badge>
            <Badge variant="outline">Outline</Badge>
            <Badge className="bg-success text-success-foreground">Success</Badge>
            <Badge className="bg-warning text-warning-foreground">Warning</Badge>
            <Badge className="bg-info text-info-foreground">Info</Badge>
          </div>
        </div>

        {/* Alerts */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Alert</h3>
          <div className="space-y-4">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertTitle>Default Alert</AlertTitle>
              <AlertDescription>This is a default informational alert message.</AlertDescription>
            </Alert>
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Error</AlertTitle>
              <AlertDescription>Something went wrong. Please try again.</AlertDescription>
            </Alert>
            <Alert className="border-success/30 bg-success/5 text-success [&>svg]:text-success">
              <CheckCircle2 className="h-4 w-4" />
              <AlertTitle>Success</AlertTitle>
              <AlertDescription>Your changes have been saved successfully.</AlertDescription>
            </Alert>
            <Alert className="border-warning/30 bg-warning/5 text-warning [&>svg]:text-warning">
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Warning</AlertTitle>
              <AlertDescription>Please review your settings before continuing.</AlertDescription>
            </Alert>
          </div>
        </div>

        {/* Radio Group */}
        <div>
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wider mb-4">Radio Group</h3>
          <RadioGroup defaultValue="3week">
            <div className="flex items-center gap-6">
              {["1 week", "2 week", "3 week", "4 week"].map((label) => (
                <div key={label} className="flex items-center space-x-2">
                  <RadioGroupItem value={label.replace(" ", "")} id={label.replace(" ", "")} />
                  <label htmlFor={label.replace(" ", "")} className="text-sm text-foreground cursor-pointer">
                    {label}
                  </label>
                </div>
              ))}
            </div>
          </RadioGroup>
        </div>
      </Section>

      {/* ═══ SPACING ═══ */}
      <Section title="Spacing Rhythm">
        <p className="text-sm text-muted-foreground mb-4">Base spacing uses a 4px grid. Common values:</p>
        <div className="flex flex-wrap gap-4 items-end">
          {[4, 8, 12, 16, 24, 32, 48, 64].map((px) => (
            <div key={px} className="flex flex-col items-center gap-2">
              <div
                className="bg-primary/30 border border-primary/50"
                style={{ width: px, height: px }}
              />
              <p className="text-xs text-muted-foreground font-mono">{px}px</p>
            </div>
          ))}
        </div>
      </Section>

      {/* ═══ DESIGN SUMMARY ═══ */}
      <Section title="Design Summary">
        <Card>
          <CardContent className="pt-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <p className="text-muted-foreground">Primary Color</p>
                <p className="font-semibold">#3B82F6 — Bright Blue</p>
              </div>
              <div>
                <p className="text-muted-foreground">Font</p>
                <p className="font-semibold">DM Sans</p>
              </div>
              <div>
                <p className="text-muted-foreground">Style</p>
                <p className="font-semibold">Dark glassmorphism, depth-layered</p>
              </div>
              <div>
                <p className="text-muted-foreground">Border Radius</p>
                <p className="font-semibold">Rounded 12px (base)</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-muted-foreground">Overall Feel</p>
                <p className="font-semibold">Premium, modern, space-themed dark UI with frosted glass cards, blue accent glows, and clean white typography on deep dark backgrounds.</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </Section>
    </div>
  )
}
