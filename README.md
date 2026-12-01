# EscalaFlow

Aplicação React 19 + TypeScript para planejar escalas de trabalho, estimar cobertura e comparar custos de contratação e horas extras.

## Executar localmente

```powershell
npm install
npm run dev
```

## Supabase

1. Copie `.env.example` para `.env.local` e configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` com os dados públicos do projeto.
2. Aplique as migrações em ordem: `supabase/migrations/20261201185920_create_multitenant_wfm_schema.sql`, `supabase/migrations/20261201190059_restrict_scenario_policies_to_authenticated.sql` e `supabase/migrations/20261201190227_create_personal_scenarios_baseline.sql`, no SQL Editor ou com a CLI Supabase vinculada ao projeto.
3. No Supabase Auth, configure a URL do app como Site URL e Redirect URL. A tela inicial permite entrar com e-mail/senha ou criar conta com nome e identificador da empresa; se a confirmação de e-mail estiver ativada, o link recebido conclui o cadastro e cria a organização com o usuário como owner.

A tabela `scenarios` usa RLS por `auth.uid()` para que cada conta leia, crie, edite e remova apenas seus cenários. Nunca use a chave `service_role` no navegador.

O schema WFM adiciona organizações, membros, setores, colaboradores e `simulation_scenarios`. A função `create_organization_with_owner()` cria uma organização, associa o usuário autenticado como owner e cria um setor inicial de forma atômica. Cenários pessoais continuam sincronizados por usuário em `scenarios`; a grade de equipe e os dados multi-tenant seguem isolados pelas políticas RLS.

## Simulação

- A demanda é configurada em pessoas simultâneas por dia e turno.
- Os modelos 6×1, 5×2 e 4×3 usam turnos de 8 horas; o modelo 12×36 considera plantões de 12 horas e uma janela semanal simplificada.
- O dimensionamento usa horas semanais e ajusta headcount pelo absenteísmo configurado. O alocador respeita folgas semanais e evita turnos sobrepostos no mesmo dia.
- A comparação financeira estima a folha do headcount dimensionado versus a equipe atual com hora extra. Valores não incluem encargos, benefícios, adicional noturno, intervalos, feriados ou regras sindicais.
- A grade e os cenários são guardados no navegador; com login, cenários também sincronizam na tabela Supabase.

## Compilar

```powershell
npm run build
```
