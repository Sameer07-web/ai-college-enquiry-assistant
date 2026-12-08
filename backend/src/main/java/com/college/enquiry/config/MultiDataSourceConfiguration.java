package com.college.enquiry.config;

import com.zaxxer.hikari.HikariDataSource;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.jdbc.autoconfigure.DataSourceProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.orm.jpa.JpaTransactionManager;
import org.springframework.transaction.PlatformTransactionManager;

import javax.sql.DataSource;
import jakarta.persistence.EntityManagerFactory;

@Configuration
public class MultiDataSourceConfiguration {

    @Bean(name = "dataSource")
    @Primary
    @ConfigurationProperties("spring.datasource.hikari")
    public HikariDataSource runtimeDataSource(DataSourceProperties properties) {
        return properties.initializeDataSourceBuilder()
                .type(HikariDataSource.class)
                .build();
    }

    @Bean(name = "jdbcTemplate")
    @Primary
    public JdbcTemplate runtimeJdbcTemplate(
            @org.springframework.beans.factory.annotation.Qualifier("dataSource")
            DataSource dataSource) {
        return new JdbcTemplate(dataSource);
    }

    @Bean(name = "transactionManager")
    @Primary
    public PlatformTransactionManager runtimeTransactionManager(EntityManagerFactory entityManagerFactory) {
        return new JpaTransactionManager(entityManagerFactory);
    }

    @Bean(name = "bootstrapDataSource")
    @ConditionalOnProperty(name = "BOOTSTRAP_DB_URL")
    public DataSource bootstrapDataSource(
            org.springframework.core.env.Environment environment) {
        return org.springframework.boot.jdbc.DataSourceBuilder.create()
                .url(environment.getRequiredProperty("BOOTSTRAP_DB_URL"))
                .username(environment.getRequiredProperty("BOOTSTRAP_DB_USERNAME"))
                .password(environment.getRequiredProperty("BOOTSTRAP_DB_PASSWORD"))
                .driverClassName(environment.getProperty(
                        "BOOTSTRAP_DB_DRIVER_CLASS_NAME", "com.mysql.cj.jdbc.Driver"))
                .type(HikariDataSource.class)
                .build();
    }

    @Bean(name = "bootstrapJdbcTemplate")
    @ConditionalOnProperty(name = "BOOTSTRAP_DB_URL")
    public JdbcTemplate bootstrapJdbcTemplate(
            @org.springframework.beans.factory.annotation.Qualifier("bootstrapDataSource")
            DataSource dataSource) {
        return new JdbcTemplate(dataSource);
    }

    @Bean(name = "bootstrapTransactionManager")
    @ConditionalOnProperty(name = "BOOTSTRAP_DB_URL")
    public PlatformTransactionManager bootstrapTransactionManager(
            @org.springframework.beans.factory.annotation.Qualifier("bootstrapDataSource")
            DataSource dataSource) {
        return new DataSourceTransactionManager(dataSource);
    }
}
