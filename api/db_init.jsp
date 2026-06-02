<%@ page contentType="application/json; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page import="java.sql.*" %>
<%@ include file="db_config.jspf" %>
<%
  // ============================================================
  //  DB INIT — Cria banco de dados e tabelas automaticamente
  //  GET /api/db_init.jsp
  //  Response: {"ok":true, "client_ip":"x.x.x.x"}
  // ============================================================

  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
  response.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");

  if ("OPTIONS".equalsIgnoreCase(request.getMethod())) {
    response.setStatus(200);
    return;
  }

  Connection con = null;
  Statement stmt = null;

  try {
    // 1. Conecta sem banco específico para poder criar o database
    con = getBaseConnection();
    stmt = con.createStatement();

    // 2. Cria o banco se não existir
    stmt.executeUpdate(
      "CREATE DATABASE IF NOT EXISTS multitone_SurgCC " +
      "CHARACTER SET utf8 COLLATE utf8_unicode_ci"
    );

    // 3. Seleciona o banco
    stmt.executeUpdate("USE multitone_SurgCC");

    // 4. Tabela de tablets (identificação por IP)
    stmt.executeUpdate(
      "CREATE TABLE IF NOT EXISTS tablets (" +
      "  ip_address VARCHAR(45) PRIMARY KEY, " +
      "  bed_id VARCHAR(50) DEFAULT '', " +
      "  bed_name VARCHAR(100) DEFAULT '', " +
      "  platform_ip VARCHAR(100) DEFAULT '', " +
      "  master_password VARCHAR(255) DEFAULT '', " +
      "  kiosk_mode TINYINT(1) DEFAULT 0, " +
      "  troubleshoot TINYINT(1) DEFAULT 0, " +
      "  events_config LONGTEXT NULL, " +
      "  categories_config LONGTEXT NULL, " +
      "  cat_key_counter INT DEFAULT 0, " +
      "  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, " +
      "  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP" +
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci"
    );

    // 5. Tabela de configs compartilhadas (substitui shared_config.json)
    stmt.executeUpdate(
      "CREATE TABLE IF NOT EXISTS tablet_config (" +
      "  id INT AUTO_INCREMENT PRIMARY KEY, " +
      "  config_key VARCHAR(50) NOT NULL UNIQUE, " +
      "  events_config LONGTEXT NULL, " +
      "  categories_config LONGTEXT NULL, " +
      "  platform_ip VARCHAR(100) DEFAULT '', " +
      "  version_label VARCHAR(50) DEFAULT '', " +
      "  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, " +
      "  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP" +
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci"
    );

    // 6. Tabela de imagens dos botões (Base64)
    stmt.executeUpdate(
      "CREATE TABLE IF NOT EXISTS button_images (" +
      "  id INT AUTO_INCREMENT PRIMARY KEY, " +
      "  filename VARCHAR(255) NOT NULL UNIQUE, " +
      "  label VARCHAR(100) DEFAULT '', " +
      "  mime_type VARCHAR(50) DEFAULT 'image/png', " +
      "  base64_data LONGTEXT NOT NULL, " +
      "  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP" +
      ") ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_unicode_ci"
    );

    // 7. Retorna sucesso com IP do cliente
    String clientIP = getClientIP(request);
    out.print("{\"ok\":true, \"client_ip\":\"" + clientIP + "\"}");

  } catch (Exception e) {
    response.setStatus(500);
    String msg = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
    out.print("{\"ok\":false, \"error\":\"" + msg.replace("\"", "'").replace("\n", " ") + "\"}");
  } finally {
    closeQuietly(con, stmt, null);
  }
%>
