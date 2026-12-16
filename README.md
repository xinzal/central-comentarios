# FALAI Analytics Studio v8

Central de analytics para TikTok e Instagram, com a central de comentários, Planner, Compare, favoritos, histórico e configurações da versão anterior preservados.

## Atualizar o projeto existente (GitHub + Vercel)
1. Extraia este ZIP. Envie `index.html`, `README.md`, a pasta `assets/` e a pasta `api/` para a raiz do repositório existente. Substitua os arquivos homônimos; não coloque tudo dentro de outra pasta.
2. Faça commit na branch que a Vercel utiliza. Confira o deploy em Deployments e abra a URL habitual do painel.
3. Não altere as variáveis de ambiente já cadastradas. Os três endpoints originais foram mantidos. A nova interface não requer outras chaves ou dependências.
4. Entre com a senha do painel, valide TikTok e Instagram nas configurações, escolha uma rede (ou todas) e clique em Atualizar métricas.

## Novidades
- Página inicial com filtros de rede e data de publicação, indicadores e rankings.
- Biblioteca de posts com busca, ordenação, paginação local, métricas e exportação CSV.
- Histórico observado de seguidores e métricas, com variação por posts comparáveis.
- Análise de comentários importados, classificação local, palavras recorrentes, mediana até resposta e mapa de calor por horário de postagem.
- Relatórios com cobertura de métricas, exportação CSV e impressão/salvamento em PDF via navegador.
- Tema de cores existente, layout responsivo e preferências anteriores preservadas.

## Dados e limites
- O histórico e os comentários permanecem no armazenamento local do navegador. A migração não muda as chaves de armazenamento; ao manter o mesmo domínio e navegador, os dados existentes continuam disponíveis. Recomenda-se exportar backup antes de atualizar.
- O filtro de data seleciona publicações pela data em que foram postadas; as métricas atuais são acumuladas. O histórico por data mostra coletas observadas, não números diários oficiais. Não há banco de dados remoto nem coleta 24h com o navegador fechado.
- Alcance somado entre posts não equivale a audiência única. Métricas indisponíveis aparecem como —, e as contagens têm indicação de cobertura. A disponibilidade depende das permissões, do tipo de mídia e da API.
- Não foram adicionadas demografia, retenção em curva, origem de tráfego, ganhos ou conversões sem dados oficiais. As integrações reais precisam ser verificadas com as credenciais e contas do proprietário.
- Segurança: mantenha `PANEL_ACCESS_SECRET` (mínimo 32 caracteres), tokens e demais credenciais nas variáveis de ambiente da Vercel, nunca no GitHub. Use repositório privado e controle de acesso adequado. O painel não é um sistema multiusuário.

## Verificação
Sintaxe dos scripts e endpoints verificada com Node. Navegação, filtros de rede/período, pesquisa, ranking e alternância para a caixa de entrada testados em Chromium com HTML/CSS/JS incorporados e armazenamento simulado. Não houve teste de rede real ou deploy. Dados simulados foram usados apenas para teste e não estão no pacote.
