package com.college.enquiry.exception;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.sql.SQLIntegrityConstraintViolationException;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.is;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class GlobalExceptionHandlerTests {

    private final MockMvc mockMvc = MockMvcBuilders
            .standaloneSetup(new FailingStubController())
            .setControllerAdvice(new GlobalExceptionHandler())
            .build();

    @Test
    @DisplayName("Should handle DataIntegrityViolationException with HTTP 409 without exposing SQL or schema details")
    void shouldHandleDataIntegrityViolationWithoutLeakingSqlDetails() throws Exception {
        mockMvc.perform(get("/test/integrity-error").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(jsonPath("$.message", is("Request violates a data integrity constraint")))
                .andExpect(content().string(not(containsString("insert into"))))
                .andExpect(content().string(not(containsString("uk_enquiries_enquiry_id"))))
                .andExpect(content().string(not(containsString("Duplicate entry"))));
    }

    @Test
    @DisplayName("Should handle MissingRequestHeaderException with HTTP 400")
    void shouldHandleMissingRequestHeader() throws Exception {
        mockMvc.perform(get("/test/required-header").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(jsonPath("$.message", is("Required request header 'X-College-Id' is missing")));
    }

    @Test
    @DisplayName("Should handle unexpected exceptions with HTTP 500 without leaking internal messages")
    void shouldHandleUnexpectedExceptionSafely() throws Exception {
        mockMvc.perform(get("/test/unexpected-error").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(content().string(not(containsString("secret internal detail"))));
    }

    @RestController
    static class FailingStubController {

        @GetMapping("/test/integrity-error")
        String triggerIntegrityError() {
            throw new DataIntegrityViolationException(
                    "could not execute statement [Duplicate entry 'abc' for key 'uk_enquiries_enquiry_id'] [insert into enquiries ...]",
                    new SQLIntegrityConstraintViolationException("Duplicate entry 'abc' for key 'uk_enquiries_enquiry_id'")
            );
        }

        @GetMapping("/test/required-header")
        String requireHeader(@RequestHeader("X-College-Id") String collegeId) {
            return collegeId;
        }

        @GetMapping("/test/unexpected-error")
        String triggerUnexpectedError() {
            throw new IllegalStateException("secret internal detail");
        }
    }
}
