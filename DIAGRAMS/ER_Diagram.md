# RollCall — Entity Relationship (ER) Diagram

```mermaid
erDiagram
    RC_USERS {
        INT_UNSIGNED id PK
        VARCHAR full_name
        VARCHAR email UK
        VARCHAR password_hash
        ENUM role "ADMIN | TEACHER | STUDENT"
        VARCHAR department
        VARCHAR roll_number
        VARCHAR semester
        TIMESTAMP created_at
    }

    RC_COURSES {
        INT_UNSIGNED id PK
        VARCHAR course_code UK
        VARCHAR course_name
        VARCHAR department
        VARCHAR semester
        VARCHAR schedule_text
        VARCHAR room
        INT_UNSIGNED teacher_id FK
    }

    RC_ENROLLMENTS {
        INT_UNSIGNED course_id PK, FK
        INT_UNSIGNED student_id PK, FK
        TIMESTAMP enrolled_at
    }

    RC_ATTENDANCE {
        INT_UNSIGNED id PK
        INT_UNSIGNED course_id FK, UK
        INT_UNSIGNED student_id FK, UK
        DATE att_date UK
        ENUM status "PRESENT | ABSENT | LATE | EXCUSED"
        VARCHAR remarks
        INT_UNSIGNED marked_by FK
        TIMESTAMP updated_at
    }

    RC_LEAVES {
        INT_UNSIGNED id PK
        INT_UNSIGNED student_id FK
        INT_UNSIGNED course_id FK
        DATE start_date
        DATE end_date
        VARCHAR reason
        ENUM status "PENDING | APPROVED | REJECTED"
        INT_UNSIGNED reviewed_by FK
        VARCHAR review_note
        TIMESTAMP created_at
        TIMESTAMP updated_at
    }

    RC_USERS ||--o{ RC_COURSES : "teaches (teacher_id)"
    RC_USERS ||--o{ RC_ENROLLMENTS : "enrolls (student_id)"
    RC_COURSES ||--o{ RC_ENROLLMENTS : "includes (course_id)"
    RC_USERS ||--o{ RC_ATTENDANCE : "receives (student_id)"
    RC_USERS ||--o{ RC_ATTENDANCE : "marks (marked_by)"
    RC_COURSES ||--o{ RC_ATTENDANCE : "tracks (course_id)"
    RC_USERS ||--o{ RC_LEAVES : "submits (student_id)"
    RC_USERS ||--o{ RC_LEAVES : "reviews (reviewed_by)"
    RC_COURSES ||--o{ RC_LEAVES : "applies_to (course_id)"
```
