package com.RA.RovArk.service;

import com.RA.RovArk.dto.AccessInfoDto;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Enumeration;
import java.util.List;
import java.util.Locale;

@Service
public class NetworkAccessService {

    private static final Logger log = LoggerFactory.getLogger(NetworkAccessService.class);

    private static final List<String> IGNORED_PREFIXES = List.of(
            "docker", "br-", "veth", "virbr", "vbox", "vmnet", "utun", "tun", "tap", "lo", "tailscale"
    );

    private final Environment environment;

    public NetworkAccessService(Environment environment) {
        this.environment = environment;
    }

    public AccessInfoDto getAccessInfo() {
        int port = resolvePort();
        String localUrl = "http://localhost:" + port;
        List<String> ips = discoverLanIpv4();
        List<String> networkUrls = ips.stream()
                .map(ip -> "http://" + ip + ":" + port)
                .toList();
        String recommended = networkUrls.isEmpty() ? localUrl : networkUrls.getFirst();
        return new AccessInfoDto(port, localUrl, networkUrls, recommended);
    }

    @EventListener(ApplicationReadyEvent.class)
    public void logStartupAddresses() {
        AccessInfoDto info = getAccessInfo();
        StringBuilder sb = new StringBuilder();
        sb.append("\nRovArk erişim adresleri:\n");
        sb.append("  Bilgisayar : ").append(info.localUrl()).append("\n");
        if (!info.networkUrls().isEmpty()) {
            sb.append("  Telefon    : ").append(info.recommendedPhoneUrl()).append(" (aynı Wi-Fi ağı)\n");
        }
        log.info("{}", sb);
    }

    private int resolvePort() {
        String raw = environment.getProperty("local.server.port");
        if (raw == null || raw.isBlank()) {
            raw = environment.getProperty("server.port", "8080");
        }
        try {
            return Integer.parseInt(raw.trim());
        } catch (NumberFormatException ex) {
            return 8080;
        }
    }

    private List<String> discoverLanIpv4() {
        List<String> candidates = new ArrayList<>();
        try {
            Enumeration<NetworkInterface> interfaces = NetworkInterface.getNetworkInterfaces();
            while (interfaces != null && interfaces.hasMoreElements()) {
                NetworkInterface nif = interfaces.nextElement();
                if (!nif.isUp() || nif.isLoopback() || nif.isVirtual()) {
                    continue;
                }
                String name = nif.getName().toLowerCase(Locale.ROOT);
                String display = nif.getDisplayName() == null ? "" : nif.getDisplayName().toLowerCase(Locale.ROOT);
                if (isIgnoredInterface(name) || isIgnoredInterface(display)) {
                    continue;
                }
                Enumeration<InetAddress> addrs = nif.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress addr = addrs.nextElement();
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress() && !addr.isLinkLocalAddress()) {
                        candidates.add(addr.getHostAddress());
                    }
                }
            }
        } catch (Exception ex) {
            log.debug("LAN address discovery skipped: {}", ex.getMessage());
        }

        return candidates.stream()
                .distinct()
                .sorted(Comparator.comparingInt(this::lanPriority).thenComparing(Comparator.naturalOrder()))
                .toList();
    }

    private boolean isIgnoredInterface(String name) {
        return IGNORED_PREFIXES.stream().anyMatch(name::startsWith);
    }

    private int lanPriority(String ip) {
        if (ip.startsWith("192.168.")) return 0;
        if (ip.startsWith("10.")) return 1;
        if (ip.startsWith("172.")) return 2;
        return 3;
    }
}
