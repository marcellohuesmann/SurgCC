<%@ page contentType="application/json; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page import="java.io.*, java.nio.charset.StandardCharsets" %>
<%!
  // Lock estático para garantir sincronização de threads na escrita do arquivo
  private static final Object fileLock = new Object();
%>
<%
  // ===== ENDPOINT PARA SALVAR CONFIGURAÇÃO COMPARTILHADA =====
  // POST: Recebe o JSON no body e grava em shared_config.json
  // Qualquer dispositivo pode ler o arquivo estático diretamente via GET.

  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
      response.setStatus(200);
      return;
  }

  if (!"POST".equalsIgnoreCase(request.getMethod())) {
      response.setStatus(405);
      out.print("{\"ok\":false, \"error\":\"Use POST para salvar.\"}");
      return;
  }

  try {
      // Força encoding UTF-8 na leitura do body (acentuação!)
      request.setCharacterEncoding("UTF-8");

      // Lê o corpo da requisição (JSON puro)
      StringBuilder sb = new StringBuilder();
      BufferedReader reader = request.getReader();
      String line;
      while ((line = reader.readLine()) != null) {
          if (sb.length() > 0) sb.append("\n");
          sb.append(line);
      }
      String jsonBody = sb.toString().trim();

      if (jsonBody.isEmpty()) {
          response.setStatus(400);
          out.print("{\"ok\":false, \"error\":\"Body vazio.\"}");
          return;
      }

      // Validação básica do JSON para evitar salvar payload corrompido
      if (!jsonBody.startsWith("{") || !jsonBody.endsWith("}")) {
          response.setStatus(400);
          out.print("{\"ok\":false, \"error\":\"Formato JSON inválido.\"}");
          return;
      }

      // Caminho real do arquivo no servidor
      String realPath = application.getRealPath("/POCICESP/shared_config.json");
      File configFile = new File(realPath);

      // Garante que o diretório existe
      configFile.getParentFile().mkdirs();

      // Grava o JSON no disco garantindo exclusão mútua (Thread-safe)
      synchronized (fileLock) {
          OutputStreamWriter writer = new OutputStreamWriter(
              new FileOutputStream(configFile), StandardCharsets.UTF_8
          );
          writer.write(jsonBody);
          writer.flush();
          writer.close();
      }

      out.print("{\"ok\":true, \"msg\":\"Configuração salva com sucesso no servidor!\", \"path\":\"" + realPath.replace("\\", "\\\\") + "\"}");

  } catch (Exception e) {
      // Define o status HTTP real de erro de servidor (500) mas escreve o JSON com detalhes
      response.setStatus(500);
      out.print("{\"ok\":false, \"error\":\"" + e.toString().replace("\"", "'").replace("\n", " ") + "\"}");
  }
%>
