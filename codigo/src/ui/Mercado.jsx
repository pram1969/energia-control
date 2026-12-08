import { LuExternalLink } from 'react-icons/lu';
import { Titulo, Cartao, Ligacao, Linha, Aviso, NOMES, OPCOES } from './base.jsx';
import { num, eur, hoje } from '../lib/format.js';
import { resumoAnual, analisar, socialTerminou } from '../lib/calc.js';

export default function Mercado({ faturas, definicoes }) {
  const semSocial = socialTerminou(definicoes, hoje());
  return (
    <>
      <Titulo>Mercado</Titulo>
      <div className="space-y-3">
        <Aviso>Esta versão ainda não compara ofertas nem recomenda mudar. Não contém preços de mercado. Use o simulador oficial com os dados abaixo.</Aviso>
        {['ele', 'gas'].map((e) => {
          const r = resumoAnual(faturas, e, { semSocial });
          if (!r) return null;
          const f = faturas.filter((x) => x.energia === e).sort((a, b) => b.fim.localeCompare(a.fim))[0];
          const porPeriodo = {};
          for (const l of f.linhas) if (l.tipo === 'energia') porPeriodo[l.periodo || 'simples'] = (porPeriodo[l.periodo || 'simples'] || 0) + l.qtd;
          const kwh = analisar(f).kwh;
          return (
            <Cartao key={e}>
              <h2 className="mb-1 font-semibold">{NOMES[e]}: dados para o simulador</h2>
              <Linha rotulo={r.completo ? 'Consumo anual' : 'Consumo anual estimado'} valor={`${num(r.kwhAnual)} kWh`} />
              <Linha rotulo={`Custo anual do contrato atual${semSocial ? ' (sem tarifa social)' : ''}`} valor={eur(r.anual)} />
              {e === 'ele' ? (
                <>
                  <Linha rotulo="Potência contratada" valor={f.potencia ? `${num(f.potencia, 2)} kVA` : '—'} />
                  <Linha rotulo="Opção horária" valor={OPCOES[f.opcao]} />
                  {f.opcao !== 'simples' && kwh > 0 && Object.entries(porPeriodo).map(([p, v]) => <Linha key={p} rotulo={`Parte em ${p === 'fora' ? 'fora de vazio' : p} (última fatura)`} valor={`${num((v / kwh) * 100)}%`} />)}
                </>
              ) : <Linha rotulo="Escalão" valor={f.escalao} />}
            </Cartao>
          );
        })}
        {semSocial && <Aviso nivel="aviso">A tarifa social terminou. O custo atual acima foi calculado com os preços das suas faturas, sem os descontos de tarifa social. Confirme na primeira fatura sem desconto, incluindo o IVA.</Aviso>}
        {!faturas.length && <Cartao><p className="text-sm text-slate-600">Registe faturas para ver aqui o seu consumo anual.</p></Cartao>}
        <Ligacao href="https://simuladorprecos.erse.pt/" target="_blank" rel="noopener noreferrer" className="w-full"><LuExternalLink /> Abrir simulador da ERSE</Ligacao>
        <p className="text-xs text-slate-500">Abre o site oficial no navegador (precisa de Internet). Nenhum dado seu é enviado pela aplicação.</p>
      </div>
    </>
  );
}
