package cn.zoom.ebh.mcp;

import cn.dev33.satoken.stp.StpUtil;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/user/mcp-token")
public class McpCredentialController {
    private final McpTokenService tokens;

    public McpCredentialController(McpTokenService tokens) {
        this.tokens = tokens;
    }

    @GetMapping
    public ResponseEntity<McpTokenService.Credential> current() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(tokens.current(StpUtil.getLoginIdAsLong()));
    }

    @PostMapping
    public ResponseEntity<McpTokenService.Credential> issue() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(tokens.issue(StpUtil.getLoginIdAsLong(), false));
    }

    @PutMapping
    public ResponseEntity<McpTokenService.Credential> regenerate() {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(tokens.issue(StpUtil.getLoginIdAsLong(), true));
    }

    @DeleteMapping
    public ResponseEntity<Void> revoke() {
        tokens.revoke(StpUtil.getLoginIdAsLong());
        return ResponseEntity.noContent().build();
    }
}
