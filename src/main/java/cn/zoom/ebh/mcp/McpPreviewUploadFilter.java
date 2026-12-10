package cn.zoom.ebh.mcp;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class McpPreviewUploadFilter extends OncePerRequestFilter {
    static final String AUTHENTICATED_USER = "cn.zoom.ebh.mcp.previewUpload.userId";
    private final McpTokenService tokens;

    McpPreviewUploadFilter(McpTokenService tokens) {
        this.tokens = tokens;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        return !"POST".equals(request.getMethod()) || !request.getRequestURI().equals(request.getContextPath() + "/mcp/import-file");
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (request.getHeader("Origin") != null) {
            response.setStatus(HttpServletResponse.SC_FORBIDDEN);
            return;
        }
        Long userId = tokens.authenticate(request.getHeader("Authorization"));
        if (userId == null) {
            response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
            response.setHeader("WWW-Authenticate", "Bearer");
            return;
        }
        request.setAttribute(AUTHENTICATED_USER, userId);
        chain.doFilter(request, response);
    }
}
