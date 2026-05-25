'use client';

import { Search, FileText, Image, ShieldCheck, Star } from 'lucide-react';

interface Step {
  id: string;
  label: string;
  description: string;
  icon: typeof Search;
  status: 'pending' | 'active' | 'done' | 'error';
}

const stepDefs = [
  { id: 'research', label: 'Pesquisa', description: 'Buscando contexto e fontes relevantes', icon: Search },
  { id: 'generation', label: 'Geração', description: 'Criando artigo completo com Opus', icon: FileText },
  { id: 'images', label: 'Imagens', description: 'Gerando featured image e diagramas', icon: Image },
  { id: 'validation', label: 'Validação', description: 'Verificando dados, URLs e tom', icon: ShieldCheck },
  { id: 'evaluation', label: 'Autoavaliação', description: 'Avaliando qualidade em 8 critérios', icon: Star },
];

export default function GenerationSteps({ completedSteps }: { completedSteps: string[] }) {
  const steps: Step[] = stepDefs.map((def, i) => {
    const completed = completedSteps.includes(def.id);
    const prevCompleted = i === 0 || completedSteps.includes(stepDefs[i - 1].id);
    return {
      ...def,
      status: completed ? 'done' : (prevCompleted && !completed ? 'active' : 'pending'),
    };
  });

  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="w-full max-w-md space-y-1">
        <div className="text-center mb-8">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-3">
            <div className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
          </div>
          <h3 className="text-[14px] font-semibold text-foreground">Gerando artigo...</h3>
          <p className="text-[12px] text-muted-foreground mt-1">Isso pode levar 1-2 minutos</p>
        </div>

        {steps.map((step, i) => {
          const Icon = step.icon;
          return (
            <div key={step.id} className={`flex items-center gap-4 px-4 py-3 rounded-[12px] transition-all duration-500 ${
              step.status === 'active' ? 'bg-primary/5 border border-primary/20' :
              step.status === 'done' ? 'bg-white/[0.04]' : 'opacity-40'
            }`}>
              <div className={`w-8 h-8 rounded-[10px] flex items-center justify-center shrink-0 ${
                step.status === 'done' ? 'bg-success/15' :
                step.status === 'active' ? 'bg-primary/15' : 'bg-white/[0.04]'
              }`}>
                {step.status === 'done' ? (
                  <span className="text-success text-[14px]">✓</span>
                ) : step.status === 'active' ? (
                  <div className="w-3 h-3 rounded-full bg-primary animate-pulse" />
                ) : (
                  <span className="text-[11px] text-white/30 font-mono">{i + 1}</span>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <Icon size={13} className={step.status === 'done' ? 'text-success' : step.status === 'active' ? 'text-primary' : 'text-white/30'} />
                  <span className={`text-[12px] font-medium ${step.status === 'done' ? 'text-foreground' : step.status === 'active' ? 'text-primary' : 'text-white/30'}`}>
                    {step.label}
                  </span>
                </div>
                <p className="text-[10px] text-muted-foreground mt-0.5">{step.description}</p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
