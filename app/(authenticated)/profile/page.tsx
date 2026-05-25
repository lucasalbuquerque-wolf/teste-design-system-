import { User, Mail, Lock, BarChart3, Calendar } from 'lucide-react';

export default function ProfilePage() {
  return (
    <div className="space-y-6 max-w-2xl">
      {/* Avatar + Name */}
      <div className="glass-card-elevated p-6">
        <div className="flex items-center gap-5">
          <div className="w-16 h-16 rounded-full bg-gradient-to-br from-accent-deep to-accent-primary/40 flex items-center justify-center text-foreground text-[24px] font-bold ring-4 ring-accent-deep/20">
            U
          </div>
          <div>
            <h2 className="text-[17px] font-bold text-foreground">Usuário</h2>
            <p className="text-[12px] text-primary font-mono capitalize mt-0.5">admin</p>
          </div>
        </div>
      </div>

      {/* Form fields */}
      <div className="glass-card p-6 space-y-4">
        <h3 className="text-[14px] font-semibold text-foreground mb-2">Dados Pessoais</h3>

        <div>
          <label className="flex items-center gap-2 text-[12px] font-medium text-muted-foreground mb-1.5">
            <User size={12} />
            Nome
          </label>
          <input
            type="text"
            placeholder="Seu nome"
            className="w-full px-4 py-2.5 rounded-[10px] border border-[rgba(59, 130, 246,0.12)] text-[13px] text-foreground placeholder:text-white/30"
          />
        </div>

        <div>
          <label className="flex items-center gap-2 text-[12px] font-medium text-muted-foreground mb-1.5">
            <Mail size={12} />
            Email
          </label>
          <input
            type="email"
            placeholder="seu@email.com"
            className="w-full px-4 py-2.5 rounded-[10px] border border-[rgba(59, 130, 246,0.12)] text-[13px] text-foreground placeholder:text-white/30"
          />
        </div>

        <div>
          <label className="flex items-center gap-2 text-[12px] font-medium text-muted-foreground mb-1.5">
            <Lock size={12} />
            Alterar Senha
          </label>
          <input
            type="password"
            placeholder="Nova senha"
            className="w-full px-4 py-2.5 rounded-[10px] border border-[rgba(59, 130, 246,0.12)] text-[13px] text-foreground placeholder:text-white/30"
          />
        </div>

        <button
          className="px-4 py-2 rounded-[10px] text-[12px] font-semibold text-primary-foreground bg-gradient-to-r from-accent-primary to-accent-deep hover:shadow-[0_0_20px_rgba(59, 130, 246,0.2)] transition-shadow mt-2"
        >
          Salvar Alterações
        </button>
      </div>

      {/* Stats */}
      <div className="glass-card p-6">
        <h3 className="text-[14px] font-semibold text-foreground mb-4">Estatísticas</h3>
        <div className="grid grid-cols-2 gap-4">
          {[
            { label: 'Artigos Criados', value: '0', icon: BarChart3 },
            { label: 'Membro desde', value: '--', icon: Calendar },
          ].map((stat) => {
            const Icon = stat.icon;
            return (
              <div key={stat.label} className="p-4 rounded-[10px] border border-[rgba(59, 130, 246,0.06)]">
                <div className="flex items-center gap-2 mb-2">
                  <Icon size={14} className="text-primary-mid" />
                  <span className="text-[10px] font-mono text-muted-foreground uppercase tracking-wider">
                    {stat.label}
                  </span>
                </div>
                <p className="text-[20px] font-bold text-foreground">{stat.value}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
