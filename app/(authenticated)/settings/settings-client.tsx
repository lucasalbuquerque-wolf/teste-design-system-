'use client';

import { useState } from 'react';
import { Plug, BookOpen, Database, Palette, Cpu, Users } from 'lucide-react';
import TabIntegrations from '@/components/settings/tab-integrations';
import TabBible from '@/components/settings/tab-bible';
import TabSources from '@/components/settings/tab-sources';
import TabBrand from '@/components/settings/tab-brand';
import TabModels from '@/components/settings/tab-models';
import TabTeam from '@/components/settings/tab-team';

interface Props {
  role: string;
  userId: string;
}

const allTabs = [
  { id: 'integrations', label: 'Integrações', icon: Plug, roles: ['admin', 'approver'] },
  { id: 'bible', label: 'Bíblia', icon: BookOpen, roles: ['admin', 'editor', 'approver'] },
  { id: 'sources', label: 'Fontes', icon: Database, roles: ['admin', 'editor', 'approver'] },
  { id: 'brand', label: 'Visual', icon: Palette, roles: ['admin', 'editor', 'approver'] },
  { id: 'models', label: 'Modelos', icon: Cpu, roles: ['admin', 'approver'] },
  { id: 'team', label: 'Equipe', icon: Users, roles: ['admin', 'editor', 'approver'] },
];

export default function SettingsClient({ role, userId }: Props) {
  const visibleTabs = allTabs.filter(t => t.roles.includes(role));
  const [activeTab, setActiveTab] = useState(visibleTabs[0]?.id || 'integrations');

  return (
    <div className="space-y-6">
      {/* Tab bar */}
      <div className="flex gap-1 p-1 rounded-[12px] glass-card w-fit overflow-x-auto">
        {visibleTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-[12px] font-medium transition-all duration-200 shrink-0 ${
                active
                  ? 'bg-white/[0.10] text-white'
                  : 'text-white/50 hover:text-white/80 hover:bg-white/[0.04]'
              }`}
            >
              <Icon size={14} className={active ? 'text-primary' : ''} />
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab content */}
      <div className="glass-card p-6">
        {activeTab === 'integrations' && <TabIntegrations role={role} />}
        {activeTab === 'bible' && <TabBible role={role} />}
        {activeTab === 'sources' && <TabSources role={role} />}
        {activeTab === 'brand' && <TabBrand role={role} />}
        {activeTab === 'models' && <TabModels role={role} />}
        {activeTab === 'team' && <TabTeam role={role} currentUserId={userId} />}
      </div>
    </div>
  );
}
