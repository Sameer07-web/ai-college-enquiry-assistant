package com.college.enquiry.rag;

import com.college.enquiry.config.AppProperties;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;

/**
 * Stores and retrieves college knowledge-base and private student binaries with strict path and symlink isolation.
 */
@Service
public class DocumentStorageService {

    private final Path rootDirectory;

    public DocumentStorageService(AppProperties appProperties) {
        this.rootDirectory = Paths.get(appProperties.getRag().getStorageRoot()).toAbsolutePath().normalize();
    }

    public String buildStorageKey(Long collegePkId, String documentId) {
        if (collegePkId == null || documentId == null || documentId.isBlank()) {
            throw new IllegalArgumentException("Tenant primary key and documentId are required");
        }
        return "colleges/" + collegePkId + "/" + documentId + ".pdf";
    }

    public String buildStudentStorageKey(Long userPkId, String documentId) {
        if (userPkId == null || documentId == null || documentId.isBlank()) {
            throw new IllegalArgumentException("User primary key and documentId are required");
        }
        return "students/" + userPkId + "/" + documentId + ".pdf";
    }

    public void save(String storageKey, byte[] content) {
        Path target = resolveSafePath(storageKey);
        try {
            Files.createDirectories(target.getParent());
            assertNoSymlinkChain(target);
            Files.write(target, content);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to store document binary", ex);
        }
    }

    public byte[] load(String storageKey) {
        Path target = resolveSafePath(storageKey);
        assertNoSymlinkChain(target);
        try {
            if (Files.exists(target)) {
                Path realRoot = rootDirectory.toRealPath();
                Path realTarget = target.toRealPath();
                if (!realTarget.startsWith(realRoot)) {
                    throw new IllegalArgumentException("Invalid document storage target");
                }
            }
            return Files.readAllBytes(target);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to read stored document binary", ex);
        }
    }

    public void deleteIfExists(String storageKey) {
        Path target = resolveSafePath(storageKey);
        assertNoSymlinkChain(target);
        try {
            Files.deleteIfExists(target);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to delete document binary", ex);
        }
    }

    private Path resolveSafePath(String storageKey) {
        if (storageKey == null || storageKey.isBlank() || storageKey.contains("..") || storageKey.startsWith("/") || storageKey.startsWith("\\")) {
            throw new IllegalArgumentException("Invalid document storage path");
        }
        Path resolved = rootDirectory.resolve(storageKey).normalize();
        if (!resolved.startsWith(rootDirectory)) {
            throw new IllegalArgumentException("Invalid document storage path");
        }
        assertNoSymlinkChain(resolved);
        return resolved;
    }

    private void assertNoSymlinkChain(Path target) {
        if (Files.isSymbolicLink(rootDirectory) || Files.isSymbolicLink(target)) {
            throw new IllegalArgumentException("Symbolic links are not permitted in document storage");
        }
        Path cursor = target;
        while (cursor != null && cursor.startsWith(rootDirectory) && !cursor.equals(rootDirectory)) {
            if (Files.isSymbolicLink(cursor)) {
                throw new IllegalArgumentException("Symbolic links are not permitted in document storage");
            }
            cursor = cursor.getParent();
        }
    }
}
