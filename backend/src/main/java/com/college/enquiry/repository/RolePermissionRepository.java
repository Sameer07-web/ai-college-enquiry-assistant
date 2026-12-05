package com.college.enquiry.repository;

import com.college.enquiry.entity.RolePermission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface RolePermissionRepository extends JpaRepository<RolePermission, Long> {

    List<RolePermission> findByRoleName(String roleName);

    boolean existsByRoleNameAndPermissionKey(String roleName, String permissionKey);
}
