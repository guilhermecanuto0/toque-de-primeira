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

// o que já foi disparado para esta vaga (fora testes)
const runs = JSON.parse(gh("run", "list", "--workflow", "reel.yml", "--limit", "40", "--json", "databaseId,createdAt,displayTitle,status,conclusion"));
const desde = vaga.t.getTime() - ANTES * 60e3;
const ate = vaga.t.getTime() + DEPOIS * 60e3;
const daVaga = runs.filter((r) => new Date(r.createdAt).getTime() >= desde && new Date(r.createdAt).getTime() <= ate && !/^Teste/.test(r.displayTitle));
const passo = (id) => JSON.parse(gh("run", "view", String(id), "--json", "jobs")).jobs?.[0]?.steps?.find((s) => /^Gerar e publicar/.test(s.name));
let reserva = false;
for (const r of daVaga) {
  const min = (agora - new Date(r.createdAt).getTime()) / 60e3;
  if (r.status === "completed") {
    // falhou antes de publicar (sem máquina, sem FFmpeg, queda de rede): a vaga ainda está livre, vai na reserva
    if (r.conclusion === "success" || passo(r.databaseId)?.conclusion === "success") {
      console.log(`vaga ${vaga.rotulo}: já feita (${r.createdAt}, ${r.conclusion})`);
      process.exit(0);
    }
    reserva = true;
    continue;
  }
  // na fila há 12 min sem máquina: cancela e manda para a reserva Linux
  if (r.status !== "in_progress" && min >= 12 && !passo(r.databaseId)?.status?.match(/in_progress|completed/)) {
    if (!process.env.RELOGIO_SECO) gh("run", "cancel", String(r.databaseId));
    console.log(`vaga ${vaga.rotulo}: ${r.databaseId} parado na fila há ${Math.round(min)} min, cancelado`);
    reserva = true;
    continue;
  }
  console.log(`vaga ${vaga.rotulo}: em andamento (${r.createdAt}, ${r.status})`);
  process.exit(0);
}
if (daVaga.length >= 3) {
  console.log(`vaga ${vaga.rotulo}: ${daVaga.length} tentativas sem sucesso, desisto desta vaga`);
  process.exit(0);
}
const args = ["workflow", "run", "reel.yml", "--ref", "main", ...(reserva ? ["-f", "maquina=ubuntu-latest"] : [])];
if (process.env.RELOGIO_SECO) {
  console.log(`vaga ${vaga.rotulo}: dispararia agora${reserva ? " na reserva Linux" : ""} (modo seco)`);
  process.exit(0);
}
if (reserva) await new Promise((ok) => setTimeout(ok, 15000)); // a execução cancelada sai do grupo de concorrência
gh(...args);
console.log(`vaga ${vaga.rotulo}: reel disparado às ${agora.toISOString()}${reserva ? " na reserva Linux" : ""}`);
