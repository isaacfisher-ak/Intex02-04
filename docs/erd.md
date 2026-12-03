```mermaid
erDiagram
    %% SHARED RELATIONSHIPS
    Pillars ||--o{ Projects : " "
    Pillars ||--o{ Inquiry_Pillar : " "
    Staff |o--o{ Inquiry_Info : " "
    Staff |o--o{ Project_Entries : " "

    %% CRM RELATIONSHIPS
    Submitters ||--o{ Inquiry_Info : " "
    Submitters ||--o{ Submitter_Organization : " "
    Inquiry_Info ||--o{ Additional_Contacts : " "
    Inquiry_Info ||--o{ Inquiry_Pillar : " "
    Inquiry_Info ||--o{ Inquiry_Support : " "
    Support_Types ||--o{ Inquiry_Support : " "

    %% FUNDING AND ACCOUNTABILITY RELATIONSHIPS
    Inquiry_Info o|--o{ Funding : " "
    Funding ||--o{ Project_Funding : " "
    Projects ||--o{ Project_Funding : " "

    %% FIELD PROJECT RELATIONSHIPS
    Projects ||--o{ Project_Entries : " "
    Project_Entries ||--o{ Project_Photos : " "
    Project_Photos ||--o{ Photo_Consent : " "
    Photo_People ||--o{ Photo_Consent : " "
    Project_Photos ||--o| Project_Review_Status : " "

    %% SHARED TABLES
    Pillars {
        int Pillar_ID PK
        text Pillar_Name UK
    }

    Staff {
        int Staff_ID PK
        text Staff_Email UK
        text Staff_First
        text Staff_Last
        text Staff_Password_Hash
        text Staff_Role
    }

    %% CRM TABLES
    Submitters {
        int Submitter_ID PK
        text Submitter_Email
        text Submitter_Phone
        text Title
        text Submitter_First_Name
        text Submitter_Last_Name
    }

    Submitter_Organization {
        int Submitter_ID PK,FK
        text Organization PK
        text Role
        text University
        text Program
    }

    Inquiry_Info {
        int Inquiry_ID PK
        int Submitter_ID FK
        timestamp Inquiry_Submitted_Timestamp
        text Source_Page
        text Inquiry_Type
        text State
        text Country
        text Giving_Range
        text Inquiry_Message
        boolean Newsletter_Opt_In
        boolean Consent_To_Be_Contacted
        text CRM_Record_Status
        int Staff_ID FK
        text CRM_Staff_Notes
        timestamp Last_Staff_Response_Timestamp
        text AI_Triage_Value
        text AI_Spam_Flag
        text AI_Suggested_Owner
        text AI_Override_Type
        text AI_Staff_Override_Log
    }

    Additional_Contacts {
        int Inquiry_ID PK,FK
        text Additional_Contact_Email PK
        text Additional_Contact_First
        text Additional_Contact_Last
        text Additional_Contact_Relation
    }

    Inquiry_Pillar {
        int Inquiry_ID PK,FK
        int Pillar_ID PK,FK
    }

    Inquiry_Support {
        int Inquiry_ID PK,FK
        int Support_Type_ID PK,FK
    }

    Support_Types {
        int Support_Type_ID PK
        text Support_Type_Name UK
    }

    %% FUNDING AND ACCOUNTABILITY TABLES
    Funding {
        int Funding_ID PK
        int Inquiry_ID FK
        decimal Amount_Awarded
        date Award_Date
    }

    Project_Funding {
        int Project_Funding_ID PK
        int Project_ID FK
        int Funding_ID FK
        int Amount_Allocated
        timestamp date
    }

    Accountability_Documents {
        int Document_ID PK
        text Document_Title
        text Document_Type
        int Fiscal_Year
        date Published_Date
        text Public_URL
    }

    %% FIELD PROJECT TABLES
    Projects {
        int Project_ID PK
        text Project_Name UK
        text Project_Description
        int Pillar_ID FK
    }

    Project_Entries {
        int Entry_ID PK
        int Project_ID FK
        timestamp Timestamp
        text Entry_Type
        text Location_GPS
        int People_Served
        int Employees
        decimal Hours
        decimal Monthly_Revenue
        text Note
        int Staff_ID FK
    }

    Project_Photos {
        int Photo_ID PK
        int EntryvID FK
        text Photo_Name
        boolean All_Consent_Recorded
    }

    Photo_People {
        int PersonvID PK
        text Person_First_Name
        text Person_Last_Name
    }

    Photo_Consent {
        int Consent_ID PK
        int Photo_ID FK
        int Person_ID FK
        text Consent_Given_By
        date Consent_Date
        text Guardian_Name
    }

    Project_Review_Status {
        int Photo_ID PK,FK
        text Review_Status
    }
```