// Relógio do Toque de Primeira: decide se agora é hora de reel e dispara o reel.yml.
// É chamado a cada 30 min de fora (cron-job.org, no minuto certo) e, como reserva, pelo agendador do GitHub
// (que pode atrasar 1-2 h). As duas chamadas passam por aqui, então nunca sai reel em dobro na mesma vaga.
import { execFileSync } from "child_process";

// grade em horário de Brasília (UTC-3, sem horário de verão)
export const GRADE = ["07:07", "08:37", "10:07", "11:37", "13:07", "14:37", "16:07", "17:37", "19:07", "20:37", "22:07", "23:37"];
const ANTES = 5; // aceita a chamada até 5 min antes da vaga
const DEPOIS = 45; // e até 45 min depois (cobre atraso do agendador sem encostar na vaga seguinte, 90 min adiante)

const gh = (...a) => execFileSync("gh", a, { encoding: "utf8" });
const agora = new Date(process.env.RELOGIO_AGORA ?? Date.now());

// vagas de hoje e de ontem (23:37 + 45 min cai depois da meia-noite) como instantes UTC
const diaBR = (d) => new Date(d.getTime() - 3 * 3600e3).toISOString().slice(0, 10);
const vagas = [];
for (const dia of [diaBR(new Date(agora.getTime() - 86400e3)), diaBR(agora)])
  for (const h of GRADE) vagas.push({ rotulo: `${dia} ${h}`, t: new Date(`${dia}T${h}:00-03:00`) });

const vaga = vagas.find((v) => agora >= v.t.getTime() - ANTES * 60e3 && agora <= v.t.getTime() + DEPOIS * 60e3);
if (!vaga) {
  console.log(`${agora.toISOString()}: fora de vaga, nada a fazer`);
  process.exit(0);
}

// já existe reel (não teste) disparado para esta vaga?
const runs = JSON.parse(gh("run", "list", "--workflow", "reel.yml", "--limit", "20", "--json", "createdAt,displayTitle,status,conclusion"));
const desde = vaga.t.getTime() - ANTES * 60e3;
const ja = runs.find((r) => new Date(r.createdAt).getTime() >= desde && !/^Teste/.test(r.displayTitle) && r.conclusion !== "cancelled");
if (ja) {
  console.log(`vaga ${vaga.rotulo}: já disparada (${ja.createdAt}, ${ja.status})`);
  process.exit(0);
}
if (process.env.RELOGIO_SECO) {
  console.log(`vaga ${vaga.rotulo}: dispararia agora (modo seco)`);
  process.exit(0);
}
gh("workflow", "run", "reel.yml", "--ref", "main");
console.log(`vaga ${vaga.rotulo}: reel disparado às ${agora.toISOString()}`);
