# RollCall — UML Class Diagram

```mermaid
classDiagram
    class User {
        <<abstract>>
        +int id
        +string name
        +string email
        -string passwordHash
        +UserRole role
        +string department
        +login(email, password)
        +logout()
        +changePassword(currentPwd, newPwd)
    }

    class Admin {
        +createUser(data)
        +updateUser(id, data)
        +resetPassword(id, newPwd)
        +manageCourse(CRUD)
        +manageEnrollments(courseId, studentIds)
    }

    class Teacher {
        +getAssignedCourses()
        +markBulkAttendance(courseId, date, entries)
        +reviewLeave(leaveId, status, note)
        +exportClassCsv(courseId, from, to)
    }

    class Student {
        +string rollNumber
        +string semester
        +viewMonthlyCalendar(courseId, month)
        +checkEligibility75()
        +submitLeaveRequest(courseId, dates, reason)
    }

    class Course {
        +int id
        +string code
        +string name
        +string schedule
        +string room
        +int teacherId
        +int[] studentIds
        +enrollStudent(studentId)
        +unenrollStudent(studentId)
    }

    class AttendanceRecord {
        +int id
        +int courseId
        +int studentId
        +date attDate
        +AttendanceStatus status
        +string remarks
        +int markedBy
        +upsertBulk()
        +calculateRate()
    }

    class LeaveRequest {
        +int id
        +int studentId
        +int courseId
        +date startDate
        +date endDate
        +string reason
        +LeaveStatus status
        +int reviewedBy
        +string reviewNote
        +approveAndMarkExcused()
    }

    class MySQLDatabase {
        -string dsn
        -PDO connection
        +connect()
        +queryAll(sql, params)
        +exec(sql, params)
    }

    User <|-- Admin
    User <|-- Teacher
    User <|-- Student
    Teacher "1" --> "*" Course : teaches
    Student "*" --> "*" Course : enrolled in
    Teacher "1" --> "*" AttendanceRecord : marks
    Course "1" --> "*" AttendanceRecord : tracks
    Student "1" --> "*" LeaveRequest : submits
    LeaveRequest ..> AttendanceRecord : auto-marks EXCUSED on approve
    MySQLDatabase <-- Course : persists
    MySQLDatabase <-- AttendanceRecord : persists
```
