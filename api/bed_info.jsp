<%@ page contentType="application/json; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page import="java.sql.*" %>
<%!
  private static final String MT_DB_URL = "jdbc:mysql://localhost:3306/multitone?useUnicode=true&characterEncoding=utf8&autoReconnect=true";
  private static final String MT_DB_USER = "multitone_user";
  private static final String MT_DB_PASS = "multitone";

  static {
    try { Class.forName("com.mysql.jdbc.Driver"); } catch (Exception e) {}
  }
%>
<%
  // ============================================================
  //  BED INFO — Retorna o nome do leito cadastrado na plataforma
  //  GET /api/bed_info.jsp?bedId=1414
  //  Response: {"ok":true, "bed_id":1414, "bed_name":"Sala 1414"}
  // ============================================================

  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");

  String bedId = request.getParameter("bedId");
  if (bedId == null || bedId.isEmpty() || !bedId.matches("\\d+")) {
    response.setStatus(400);
    out.print("{\"ok\":false, \"error\":\"bedId inválido ou ausente\"}");
    return;
  }

  Connection con = null;
  PreparedStatement ps = null;
  ResultSet rs = null;

  try {
    con = DriverManager.getConnection(MT_DB_URL, MT_DB_USER, MT_DB_PASS);

    // Tenta buscar na tabela beds (estrutura padrão Multitone)
    // A tabela pode ter colunas como: id, name, description, etc.
    // Tentamos múltiplas queries para compatibilidade
    String bedName = null;

    // Tentativa 1: tabela beds com coluna name
    try {
      ps = con.prepareStatement("SELECT name FROM beds WHERE id = ?");
      ps.setInt(1, Integer.parseInt(bedId));
      rs = ps.executeQuery();
      if (rs.next()) {
        bedName = rs.getString("name");
      }
    } catch (Exception e1) {
      // Tabela/coluna não existe, tenta alternativa
      try { if (rs != null) rs.close(); } catch (Exception x) {}
      try { if (ps != null) ps.close(); } catch (Exception x) {}

      // Tentativa 2: tabela bed com coluna bed_name
      try {
        ps = con.prepareStatement("SELECT bed_name FROM bed WHERE id_bed = ?");
        ps.setInt(1, Integer.parseInt(bedId));
        rs = ps.executeQuery();
        if (rs.next()) {
          bedName = rs.getString("bed_name");
        }
      } catch (Exception e2) {
        try { if (rs != null) rs.close(); } catch (Exception x) {}
        try { if (ps != null) ps.close(); } catch (Exception x) {}

        // Tentativa 3: tabela beds com coluna description
        try {
          ps = con.prepareStatement("SELECT description FROM beds WHERE id = ?");
          ps.setInt(1, Integer.parseInt(bedId));
          rs = ps.executeQuery();
          if (rs.next()) {
            bedName = rs.getString("description");
          }
        } catch (Exception e3) {
          // Nenhuma tabela encontrada
        }
      }
    }

    if (bedName != null && !bedName.isEmpty()) {
      // Escapa aspas no nome
      bedName = bedName.replace("\"", "\\\"").replace("\n", " ");
      out.print("{\"ok\":true, \"bed_id\":" + bedId + ", \"bed_name\":\"" + bedName + "\"}");
    } else {
      out.print("{\"ok\":true, \"bed_id\":" + bedId + ", \"bed_name\":null}");
    }

  } catch (Exception e) {
    response.setStatus(500);
    String msg = e.getMessage() != null ? e.getMessage() : e.getClass().getSimpleName();
    out.print("{\"ok\":false, \"error\":\"" + msg.replace("\"", "'").replace("\n", " ") + "\"}");
  } finally {
    try { if (rs != null) rs.close(); } catch (Exception e) {}
    try { if (ps != null) ps.close(); } catch (Exception e) {}
    try { if (con != null) con.close(); } catch (Exception e) {}
  }
%>
