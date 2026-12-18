# Minha Bíblia Sagrada — App Mobile (React Native / Expo)

Aplicativo mobile em **React Native + Expo Router + TypeScript** integrado à API REST da Bíblia Sagrada (`/api/v1`).

## Recursos

- **Leitor bíblico completo:** 66 livros, 1.189 capítulos e 31.106 versículos (Almeida Corrigida Fiel), com seletor rápido de capítulos, navegação anterior/próximo e controle de tamanho da fonte.
- **Busca full-text + Referência rápida:** Pesquisa por palavra/frase via FTS5 e detecção automática de referências como `João 3:16`, `Sl 23` ou `1 Co 13:4`.
- **Versículo do Dia e Aleatório:** Card diário determinístico e sorteio de versículos (com filtro por testamento) + compartilhamento nativo.
- **Favoritos e Destaques:** Salve versículos favoritos, aplique cores de marca-texto e continue de onde parou — tudo persistido localmente via `AsyncStorage`.
- **Tema Claro / Escuro / Sistema:** Paleta editorial pensada para leitura confortável em qualquer ambiente.

## Como rodar

1. **Suba a API na raiz do repositório:**
   ```bash
   npm start
   ```

2. **Instale as dependências do app mobile:**
   ```bash
   cd mobile
   npm install
   ```

3. **Configure a URL da API (opcional):**
   Copie `.env.example` para `.env` e ajuste `EXPO_PUBLIC_API_URL` (no Expo Go em celular físico, use o IP local da sua máquina; também é possível alterar direto na aba **Ajustes** do app).

4. **Inicie o Expo:**
   ```bash
   npm start
   ```
   Pressione `a` (Android), `i` (iOS), `w` (Web) ou escaneie o QR Code no aplicativo **Expo Go**.
