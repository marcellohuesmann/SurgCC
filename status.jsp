<%@ page contentType="application/json; charset=UTF-8" pageEncoding="UTF-8" %>
<%@ page import="java.sql.*" %>
<%!
  // Configuração do banco da plataforma Multitone (para consultar eventos)
  private static final String MULTITONE_DB_URL = "jdbc:mysql://localhost:3306/multitone?useUnicode=true&characterEncoding=utf8&autoReconnect=true";
  private static final String MULTITONE_DB_USER = "multitone_user";
  private static final String MULTITONE_DB_PASS = "multitone";

  static {
    try { Class.forName("com.mysql.jdbc.Driver"); } catch (Exception e) { /* driver in lib/ */ }
  }

  private Connection getMultitoneCon() throws SQLException {
    return DriverManager.getConnection(MULTITONE_DB_URL, MULTITONE_DB_USER, MULTITONE_DB_PASS);
  }

  private void closeQuietlyStatus(Connection c, Statement s, ResultSet r) {
    try { if (r != null) r.close(); } catch (Exception e) {}
    try { if (s != null) s.close(); } catch (Exception e) {}
    try { if (c != null) c.close(); } catch (Exception e) {}
  }
%>
<%
// Retorna o status dos eventos ativos para um bedId
// Uso: status.jsp?bedId=2711
// Retorna JSON: { "events": [ { "eventId": 1, "t0": ..., "t1": ..., "t2": ..., "t3": ... }, ... ] }

response.setHeader("Access-Control-Allow-Origin", "*");
response.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");

String bedId = request.getParameter("bedId");
if (bedId == null || bedId.isEmpty() || !bedId.matches("\\d+")) {
    response.setStatus(400);
    out.print("{\"error\":\"bedId inválido ou ausente\"}");
    return;
}

Connection con = null;
PreparedStatement ps = null;
ResultSet r = null;

try {
    con = getMultitoneCon();
    // Busca eventos ativos (t3 IS NULL = não finalizado) para este bed
    ps = con.prepareStatement(
        "SELECT e.id_event_type, e.t0, e.t1, e.t2, e.t3 " +
        "FROM events e " +
        "WHERE e.id_bed = ? AND e.t3 IS NULL " +
        "ORDER BY e.t0 DESC"
    );
    ps.setInt(1, Integer.parseInt(bedId));
    r = ps.executeQuery();

    StringBuilder sb = new StringBuilder();
    sb.append("{\"events\":[");
    boolean first = true;
    while (r.next()) {
        if (!first) sb.append(",");
        first = false;
        
        // Leitura resiliente de data/timestamp para milissegundos epoch (Long)
        java.sql.Timestamp t0 = r.getTimestamp("t0");
        java.sql.Timestamp t1 = r.getTimestamp("t1");
        java.sql.Timestamp t2 = r.getTimestamp("t2");
        java.sql.Timestamp t3 = r.getTimestamp("t3");

        sb.append("{");
        sb.append("\"eventId\":").append(r.getInt("id_event_type")).append(",");
        sb.append("\"t0\":").append(t0 != null ? t0.getTime() : "null").append(",");
        sb.append("\"t1\":").append(t1 != null ? t1.getTime() : "null").append(",");
        sb.append("\"t2\":").append(t2 != null ? t2.getTime() : "null").append(",");
        sb.append("\"t3\":").append(t3 != null ? t3.getTime() : "null");
        sb.append("}");
    }
    sb.append("]}");
    out.print(sb.toString());

} catch (Exception e) {
    response.setStatus(500);
    String errorMsg = (e != null && e.getMessage() != null) ? e.getMessage() : "Erro interno desconhecido";
    out.print("{\"error\":\"" + errorMsg.replace("\"", "'").replace("\n", " ") + "\"}");
} finally {
    closeQuietlyStatus(con, ps, r);
}
%>
