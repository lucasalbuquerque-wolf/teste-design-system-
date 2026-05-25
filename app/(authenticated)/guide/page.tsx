'use client';

import { useState, useRef, useEffect } from 'react';
import { Search, Rocket, BarChart3, CalendarDays, Compass, PenTool, Sliders, FileText, Settings, BookOpen, HelpCircle, ArrowRight, CheckCircle2, Circle, Lightbulb } from 'lucide-react';

// ── Section definitions ──
const sections = [
  { id: 'start', title: 'Primeiros Passos', icon: Rocket },
  { id: 'dashboard', title: 'Dashboard', icon: BarChart3 },
  { id: 'calendar', title: 'Calendário', icon: CalendarDays },
  { id: 'strategy', title: 'Estratégia', icon: Compass },
  { id: 'editor', title: 'Editor', icon: PenTool },
  { id: 'tone', title: 'Ajuste de Tom', icon: Sliders },
  { id: 'articles', title: 'Artigos', icon: FileText },
  { id: 'settings', title: 'Configurações', icon: Settings },
  { id: 'glossary', title: 'Glossário', icon: BookOpen },
  { id: 'faq', title: 'FAQ', icon: HelpCircle },
];

function Tip({ children }: { children: React.ReactNode }) {
  return (
    <div className="glass-card border-l-[3px] border-primary p-4 my-4 flex gap-3">
      <Lightbulb size={14} className="text-primary shrink-0 mt-0.5" />
      <div className="text-[12px] text-muted-foreground leading-relaxed">{children}</div>
    </div>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} className="inline-flex items-center gap-1 text-[12px] text-white/70 hover:text-white hover:underline font-medium transition-colors">
      {children} <ArrowRight size={11} />
    </a>
  );
}

function H2({ id, children }: { id?: string; children: React.ReactNode }) {
  return <h2 id={id} className="text-[17px] font-bold text-foreground mt-8 mb-3 scroll-mt-20">{children}</h2>;
}

function H3({ children }: { children: React.ReactNode }) {
  return <h3 className="text-[14px] font-semibold text-foreground mt-5 mb-2">{children}</h3>;
}

function P({ children }: { children: React.ReactNode }) {
  return <p className="text-[13px] text-muted-foreground leading-relaxed mb-3">{children}</p>;
}

function Check({ done, children }: { done?: boolean; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-2 py-1">
      {done ? <CheckCircle2 size={14} className="text-success shrink-0" /> : <Circle size={14} className="text-white/30 shrink-0" />}
      <span className={`text-[12px] ${done ? 'text-foreground' : 'text-muted-foreground'}`}>{children}</span>
    </div>
  );
}

function Term({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="py-2 border-b border-[rgba(59, 130, 246,0.06)]">
      <span className="text-[13px] font-semibold text-primary">{term}</span>
      <p className="text-[12px] text-muted-foreground mt-0.5 leading-relaxed">{children}</p>
    </div>
  );
}

function Faq({ q, children }: { q: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-[rgba(59, 130, 246,0.06)]">
      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-between py-3 text-left">
        <span className="text-[13px] font-medium text-foreground">{q}</span>
        <span className={`text-muted-foreground transition-transform ${open ? 'rotate-45' : ''}`}>+</span>
      </button>
      {open && <div className="pb-3 text-[12px] text-muted-foreground leading-relaxed">{children}</div>}
    </div>
  );
}

// ── Main component ──
export default function GuidePage() {
  const [activeSection, setActiveSection] = useState('start');
  const [search, setSearch] = useState('');
  const contentRef = useRef<HTMLDivElement>(null);

  // Scroll tracking
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.target.id) {
          setActiveSection(entry.target.id);
        }
      }
    }, { rootMargin: '-80px 0px -60% 0px' });

    const headings = contentRef.current?.querySelectorAll('h2[id]');
    headings?.forEach(h => observer.observe(h));
    return () => observer.disconnect();
  }, []);

  const filteredSections = search
    ? sections.filter(s => s.title.toLowerCase().includes(search.toLowerCase()))
    : sections;

  return (
    <div className="flex gap-6 -mx-6 -mt-6 min-h-[calc(100vh-112px)]">
      {/* ── Internal sidebar ── */}
      <div className="w-[200px] shrink-0 py-6 pl-6 sticky top-14 h-[calc(100vh-112px)] overflow-y-auto">
        <div className="relative mb-4">
          <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar..."
            className="w-full pl-8 pr-3 py-1.5 rounded-[8px] border border-[rgba(59, 130, 246,0.08)] text-[11px] text-foreground placeholder:text-white/30" />
        </div>
        <nav className="space-y-0.5">
          {filteredSections.map(s => {
            const Icon = s.icon;
            const active = activeSection === s.id;
            return (
              <a key={s.id} href={`#${s.id}`} onClick={() => setActiveSection(s.id)}
                className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-[11px] transition-all ${active ? 'bg-white/[0.08] text-white font-medium border-l-[2px] border-primary' : 'text-white/50 hover:text-white/80 hover:bg-white/[0.04] border-l-[2px] border-transparent'}`}>
                <Icon size={12} />{s.title}
              </a>
            );
          })}
        </nav>
      </div>

      {/* ── Content ── */}
      <div ref={contentRef} className="flex-1 py-6 pr-6 overflow-y-auto max-w-[720px]">

        {/* ── 1. Primeiros Passos ── */}
        <H2 id="start">Primeiros Passos</H2>
        <P>Configure o Umbler Editorial Engine nesta ordem para começar a gerar conteúdo em minutos.</P>

        <H3>Checklist de Configuração</H3>
        <div className="glass-card p-4 space-y-1 mb-4">
          <Check>Configurar API Anthropic (Claude) em Configurações → Integrações</Check>
          <Check>Configurar WordPress (URL + usuário + App Password)</Check>
          <Check>Conectar Google Search Console via OAuth</Check>
          <Check>Revisar a Bíblia Editorial (Global + formatos)</Check>
          <Check>Adicionar Fontes de conhecimento (URLs da empresa)</Check>
          <Check>Configurar Identidade Visual (cores, logo, prompt Ideogram)</Check>
          <Check>Criar primeira Estratégia</Check>
          <Check>Gerar primeiro artigo pelo Editor</Check>
        </div>

        <Tip>Comece com a API Anthropic — sem ela, nenhuma geração funciona. Ideogram e WordPress podem ser configurados depois.</Tip>
        <NavLink href="/settings">Ir para Configurações →</NavLink>

        {/* ── 2. Dashboard ── */}
        <H2 id="dashboard">Dashboard</H2>
        <P>O Dashboard mostra a saúde do seu conteúdo com dados reais do Google Search Console.</P>

        <H3>KPIs Hero</H3>
        <P>Três cards no topo: <strong>Cliques Orgânicos</strong> (total do período com sparkline), <strong>Artigos no Ciclo</strong> (progresso da estratégia ativa), <strong>Top Artigo</strong> (melhor performer).</P>

        <H3>Toggles de Métricas</H3>
        <P>Quatro botões que ativam/desativam linhas no gráfico: Cliques (teal), Impressões (verde médio), CTR (brilhante), Posição (cream). Clique para focar em uma métrica específica.</P>

        <H3>6 Tabs</H3>
        <P><strong>Performance:</strong> tabela estilo GSC com páginas, cliques, impressões, CTR, posição. <strong>Formatos & Clusters:</strong> bar charts por formato e cluster. <strong>Correlações:</strong> formato×CTR, nota×posição. <strong>Content Decay:</strong> artigos em queda. <strong>Visibilidade IA:</strong> checks de citação em LLMs. <strong>Custos:</strong> gasto API por modelo.</P>

        <Tip>Use o filtro de período (7d/28d/3m) e ative "Comparar período" para ver tendências. Artigos com queda de posição de 5+ aparecem nos alertas.</Tip>
        <NavLink href="/">Ir para Dashboard →</NavLink>

        {/* ── 3. Calendário ── */}
        <H2 id="calendar">Calendário</H2>
        <P>O calendário editorial é preenchido automaticamente quando uma estratégia é aprovada. Cada slot representa um artigo planejado.</P>

        <H3>Slots</H3>
        <P>Cada slot tem: data planejada, formato (cor), pauta sugerida, keyword. Status por cor: vazio (sem artigo), planejado (aguardando geração), em progresso (artigo gerado), concluído (publicado).</P>

        <H3>Ações</H3>
        <P><strong>Admin:</strong> drag-and-drop para mover slots, mudar datas, mudar responsável. <strong>Editor:</strong> clique no slot para ir ao Editor e gerar o artigo. <strong>Criar Avulso:</strong> admin e editor podem criar slots fora da estratégia.</P>

        <Tip>Slots atrasados (data passada sem artigo) aparecem como badge no ícone do Calendário na sidebar.</Tip>
        <NavLink href="/calendar">Ir para Calendário →</NavLink>

        {/* ── 4. Estratégia ── */}
        <H2 id="strategy">Estratégia</H2>
        <P>A estratégia define o mix de conteúdo para cada ciclo editorial. A engine usa o Framework de 4 Variáveis para decidir.</P>

        <H3>Framework de 4 Variáveis</H3>
        <P>Cada variável tem peso de 25%:</P>
        <div className="space-y-1 mb-3">
          <P><strong>1. Maturidade do Blog (25%):</strong> Analisa a distribuição atual de formatos e identifica gaps.</P>
          <P><strong>2. Gaps de Funil (25%):</strong> Cobertura TOFU/MOFU/BOFU insuficiente.</P>
          <P><strong>3. Oportunidades de Mercado (25%):</strong> Dados do GSC e tendências.</P>
          <P><strong>4. Foco do Usuário (25% × peso):</strong> O que você definiu como prioridade.</P>
        </div>

        <H3>Ciclos</H3>
        <P>Semanal (~2-3 artigos), quinzenal (~4-6), mensal (~8-12). A engine recomenda baseado no tamanho da equipe.</P>

        <H3>Relatório de Período</H3>
        <P>Ao concluir uma estratégia, o sistema gera relatório automático: planejado vs executado, performance por formato, padrões identificados, recomendações para o próximo ciclo. Inclui correlação tom × performance.</P>

        <Tip>O peso do foco vai de 0% (dados decidem tudo) a 100% (sua prioridade domina). 30% é o padrão equilibrado.</Tip>
        <NavLink href="/strategy">Ir para Estratégia →</NavLink>

        {/* ── 5. Editor ── */}
        <H2 id="editor">Editor</H2>
        <P>O Editor é onde artigos são gerados, revisados e aprovados.</P>

        <H3>3 Modos de Entrada</H3>
        <P><strong>Via Estratégia:</strong> selecione um slot do calendário. <strong>Pesquisa Auto:</strong> a engine pesquisa trends e sugere a pauta. <strong>Tema Manual:</strong> defina tema, formato e keyword.</P>

        <H3>5 Passos da Geração</H3>
        <div className="glass-card p-4 space-y-2 mb-4">
          {['Pesquisa — Contexto, fontes e dados relevantes', 'Geração — Artigo completo em HTML via Opus', 'Imagens — Featured image (Ideogram) + diagramas (SVG)', 'Validação — Dados, URLs, palavras proibidas, CTAs, tom', 'Autoavaliação — Notas 1-10 em 8 critérios'].map((s, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-primary/15 flex items-center justify-center text-[10px] font-mono text-primary shrink-0">{i + 1}</span>
              <span className="text-[12px] text-muted-foreground">{s}</span>
            </div>
          ))}
        </div>

        <H3>Preview Split View</H3>
        <P><strong>Esquerda (65%):</strong> HTML renderizado com featured image, blocos, CTAs. <strong>Direita (35%):</strong> Autoavaliação com notas por critério, correções rápidas de tom (pills contextuais), SEO/meta editável, links, ações (WordPress, copiar HTML, baixar, regenerar).</P>

        <H3>Screenshots Pendentes</H3>
        <P>Quando o artigo precisa de screenshots reais do Umbler Talk, cards com borda amarela aparecem no painel de imagens. Faça upload e o status muda automaticamente de "Imagens Pendentes" para "Em Revisão".</P>

        <Tip>O Editor mostra um banner de drift se os últimos artigos do formato foram repetidamente corrigidos no mesmo aspecto. Clique "Aplicar sugestão" para ajustar automaticamente.</Tip>
        <NavLink href="/editor">Ir para Editor →</NavLink>

        {/* ── 6. Ajuste de Tom ── */}
        <H2 id="tone">Ajuste de Tom</H2>
        <P>O sistema de tom permite calibrar a personalidade dos artigos. No Editor, correções rápidas via pills ("Menos formal", "Mais dados", etc). Os 7 sliders detalhados ficam em Configurações → Bíblia → dentro de cada formato.</P>

        <div className="space-y-2 mb-4">
          {[
            ['Formalidade (0-100)', '0 = descontraído, coloquial. 50 = Bíblia padrão. 100 = institucional, sóbrio.'],
            ['Profundidade Técnica (0-100)', '0 = leigo, exemplos do dia a dia. 100 = termos especializados, profundidade técnica.'],
            ['Provocação (0-100)', '0 = neutro, sem polêmicas. 100 = teses ousadas, perguntas retóricas fortes.'],
            ['Menções Umbler (0-100)', '0 = quase nenhuma menção ao produto. 100 = Umbler Talk em toda seção.'],
            ['Densidade de Dados (0-100)', '0 = narrativo, histórias. 100 = estatísticas em todo parágrafo.'],
            ['Tamanho de Frases (0-100)', '0 = frases bem curtas (máx 15 palavras). 100 = frases elaboradas.'],
            ['Intensidade de CTAs (0-100)', '0 = CTAs sutis, contextuais. 100 = CTAs diretos, urgentes.'],
          ].map(([title, desc]) => (
            <div key={title} className="p-2 rounded-[8px]">
              <span className="text-[11px] font-medium text-foreground">{title}</span>
              <p className="text-[10px] text-muted-foreground mt-0.5">{desc}</p>
            </div>
          ))}
        </div>

        <H3>Drift Detection</H3>
        <P>Quando 3+ artigos do mesmo formato são corrigidos pelo mesmo problema (ex: "formalidade excessiva"), o sistema detecta um <strong>drift</strong> e sugere ajuste automático. Isso é injetado no prompt da próxima geração.</P>

        <H3>Tone Snapshot</H3>
        <P>A cada geração, o estado dos 7 sliders é salvo no artigo. Isso permite comparar o tom usado vs. a performance no GSC.</P>

        <Tip>A Bíblia é a lei; os sliders são o tempero. Se precisar resetar, o admin pode "Resetar pra Bíblia" no editor.</Tip>

        {/* ── 7. Artigos ── */}
        <H2 id="articles">Artigos</H2>
        <P>O acervo mostra todos os artigos com busca, filtros e detalhe completo.</P>

        <H3>Status do Artigo</H3>
        <P><strong>Rascunho →</strong> Imagens Pendentes → <strong>Em Revisão →</strong> Aprovado → <strong>Enviado ao WP →</strong> Publicado → Atualizar. Transições automáticas quando imagens são completadas ou WordPress confirma publicação.</P>

        <H3>Feedback</H3>
        <P>Todos podem dar feedback em qualquer artigo. Campos: o que mudou, por quê, categoria (tom/dados/CTA/estrutura/imagens/SEO), severidade (menor/moderado/grave), e checkbox "drift detectado" com tipo.</P>

        <Tip>Artigos com 6+ meses sem atualização ou status "Atualizar" mostram um alerta visual na tabela e no detalhe.</Tip>
        <NavLink href="/articles">Ir para Artigos →</NavLink>

        {/* ── 8. Configurações ── */}
        <H2 id="settings">Configurações</H2>
        <P>6 tabs para configurar todo o sistema.</P>

        <H3>Integrações</H3>
        <P>Anthropic (Claude), Ideogram, WordPress, Google Search Console. Cada uma com input mascarado, botão "Testar Conexão" e dot de status verde/vermelho.</P>

        <H3>Bíblia Editorial</H3>
        <P>7 configs (global + 6 formatos). System prompt, tom, palavras proibidas (tag input), fórmulas de título, pesos de autoavaliação (sliders %).</P>

        <H3>Fontes</H3>
        <P>URLs crawleáveis, documentos internos, biblioteca de links com frequência (high/medium/low/never) e cluster.</P>

        <H3>Identidade Visual</H3>
        <P>Color pickers, tipografia, logo, imagens referência, prompt Ideogram, estilo SVG.</P>

        <H3>Modelos IA</H3>
        <P>Opus (geração), Sonnet (validação), Haiku (parsing). Configurável por tarefa.</P>

        <H3>Equipe</H3>
        <P>Capacidade, membros (mudar role/desativar), convites (enviar/reenviar/cancelar), desativados (reativar), audit log.</P>

        <Tip>Admins controlam tudo. Editors veem Bíblia (read-only), editam Fontes. Approvers veem tudo read-only.</Tip>
        <NavLink href="/settings">Ir para Configurações →</NavLink>

        {/* ── 9. Glossário ── */}
        <H2 id="glossary">Glossário</H2>
        <div className="glass-card p-4 mb-4">
          <Term term="Ciclo">Período de planejamento editorial (semanal, quinzenal ou mensal). Define quantos artigos serão produzidos.</Term>
          <Term term="Cluster">Grupo temático de artigos interligados. Tem 1 página pilar (2000+ palavras) e 5-10 satélites (800-1500 palavras).</Term>
          <Term term="Pilar">Artigo principal e mais completo de um cluster. Todos os satélites linkam para ele.</Term>
          <Term term="Satélite">Artigo mais curto e específico que orbita um pilar e linka para ele.</Term>
          <Term term="TOFU (Top of Funnel)">Conteúdo para quem está descobrindo o problema. Glossários, conceituais.</Term>
          <Term term="MOFU (Middle of Funnel)">Conteúdo para quem está avaliando soluções. How-tos, listicles.</Term>
          <Term term="BOFU (Bottom of Funnel)">Conteúdo para quem está decidindo comprar. Comparativos, trials.</Term>
          <Term term="Cold Start">Modo de estratégia quando não há dados de GSC. Usa keyword research e análise de concorrentes.</Term>
          <Term term="Data-Driven">Modo de estratégia quando há dados suficientes do GSC para basear decisões.</Term>
          <Term term="Drift">Desvio repetido do tom configurado. Detectado automaticamente quando 3+ feedbacks reportam o mesmo problema.</Term>
          <Term term="Tone Snapshot">Foto dos 7 sliders de tom no momento da geração. Salvo no artigo para análise posterior.</Term>
          <Term term="Content Decay">Queda de performance de um artigo publicado ao longo do tempo. Detectado via GSC.</Term>
          <Term term="GEO (Generative Engine Optimization)">Otimização para ser citado por IAs como ChatGPT, Perplexity, Google AI Overviews.</Term>
          <Term term="Featured Snippet">Resultado destacado no Google que mostra resposta direta. Formato ideal para glossários.</Term>
          <Term term="Schema Markup">Código JSON-LD que ajuda mecanismos de busca a entender o conteúdo. HowTo, FAQPage, Article.</Term>
        </div>

        {/* ── 10. FAQ ── */}
        <H2 id="faq">FAQ</H2>
        <div className="glass-card p-4 mb-8">
          <Faq q="Quanto custa por artigo?">
            Depende do modelo. Com Opus para geração (~$0.06/artigo), Sonnet para validação+avaliação (~$0.02), e Ideogram para featured image (~$0.02), o custo total fica entre $0.08-0.15 por artigo. Veja o breakdown na tab Custos do Dashboard.
          </Faq>
          <Faq q="Posso editar o HTML depois de gerar?">
            Sim. O HTML gerado é editável no WordPress após envio como draft. Você também pode copiar o HTML e colar em qualquer editor. O preview no Editor mostra exatamente como ficará.
          </Faq>
          <Faq q="O que acontece se a API Anthropic cair?">
            A geração falhará com mensagem de erro. O artigo não será salvo parcialmente. Tente novamente quando a API voltar. Status das APIs é verificável em Configurações → Integrações → Testar Conexão.
          </Faq>
          <Faq q="Como convido alguém para a equipe?">
            Vá em Configurações → Equipe → Convidar Membro. Insira email e role. Um link será gerado (válido 72h). Compartilhe o link — o convidado cria a senha e já acessa.
          </Faq>
          <Faq q="O que é a autoavaliação?">
            Após gerar o artigo, o Claude Sonnet avalia em 8 critérios (tom, dados, SEO, etc.) de 1 a 10. A nota geral é a média ponderada pelos pesos definidos na Bíblia. Artigos com nota abaixo de 5 devem ser regenerados.
          </Faq>
          <Faq q="Posso usar outro modelo de IA?">
            Sim. Em Configurações → Modelos IA, troque o modelo de cada tarefa. Opus para máxima qualidade, Sonnet para equilíbrio, Haiku para velocidade e custo baixo.
          </Faq>
          <Faq q="O calendário é obrigatório?">
            Não. Você pode gerar artigos avulsos pelo modo Manual ou Pesquisa Auto do Editor. O calendário é recomendado para manter consistência e seguir a estratégia.
          </Faq>
          <Faq q="Como funciona o content decay?">
            O sistema monitora a performance dos artigos via GSC. Se um artigo perde posição, impressões ou cliques significativamente, um alerta é gerado com sugestão de ação (atualizar, reescrever, etc.).
          </Faq>
          <Faq q="O que é visibilidade IA?">
            Verifica se a Umbler é citada quando alguém pergunta sobre atendimento WhatsApp para IAs como ChatGPT. O admin configura 10 queries e roda o check periodicamente.
          </Faq>
          <Faq q="Posso ter mais de um admin?">
            Sim, sem limite. Mas o sistema exige pelo menos 1 admin ativo — o último admin não pode ser rebaixado nem desativado.
          </Faq>
        </div>
      </div>
    </div>
  );
}
