```mermaid
erDiagram
    %% SHARED RELATIONSHIPS
    Pillars ||--o{ Projects : " "
    Pillars ||--o{ InquiryPillar : " "
    Staff |o--o{ InquiryInfo : " "
    Staff |o--o{ ProjectEntries : " "

    %% CRM RELATIONSHIPS
    Submitters ||--o{ InquiryInfo : " "
    Submitters ||--o{ Submitter_Organization : " "
    InquiryInfo ||--o{ AdditionalContacts : " "
    InquiryInfo ||--o{ InquiryPillar : " "
    InquiryInfo ||--o{ InquirySupport : " "
    SupportTypes ||--o{ InquirySupport : " "

    %% FUNDING AND ACCOUNTABILITY RELATIONSHIPS
    InquiryInfo o|--o{ Funding : " "
    Funding ||--o{ ProjectFunding : " "
    Projects ||--o{ ProjectFunding : " "

    %% FIELD PROJECT RELATIONSHIPS
    Projects ||--o{ ProjectEntries : " "
    ProjectEntries ||--o{ ProjectPhotos : " "
    ProjectPhotos ||--o{ PhotoConsent : " "
    PhotoPeople ||--o{ PhotoConsent : " "
    ProjectPhotos ||--o| ProjectReviewStatus : " "

    %% SHARED TABLES
    Pillars {
        int PillarID PK
        text PillarName UK
    }

    Staff {
        int StaffID PK
        text StaffEmail UK
        text StaffFirst
        text StaffLast
        text StaffPassword
        text StaffRole
    }

    %% CRM TABLES
    Submitters {
        int SubmitterID PK
        text SubmitterEmail
        text SubmitterPhone
        text Title
        text SubmitterFirstName
        text SubmitterLastName
    }

    Submitter_Organization {
        int SubmitterID PK,FK
        text Organization PK
        text Role
        text University
        text Program
    }

    InquiryInfo {
        int InquiryID PK
        int SubmitterID FK
        timestamp InquirySubmittedTimestamp
        text SourcePage
        text State
        text Country
        text GivingRange
        text InquiryMessage
        boolean NewsletterOptIn
        boolean ConsentToBeContacted
        text CRMRecordStatus
        int StaffID FK
        text CRMStaffNotes
        timestamp LastStaffResponseTimestamp
        text AITriageValue
        text AISpamFlag
        text AISuggestedOwner
        text AIOverrideType
        text AIStaffOverrideLog
    }

    AdditionalContacts {
        int InquiryID PK,FK
        text AdditionalContactEmail PK
        text AdditionalContactFirst
        text AdditionalContactLast
        text AdditionalContactRelation
    }

    InquiryPillar {
        int InquiryID PK,FK
        int PillarID PK,FK
    }

    InquirySupport {
        int InquiryID PK,FK
        int SupportTypeID PK,FK
    }

    SupportTypes {
        int SupportTypeID PK
        text SupportTypeName UK
    }

    %% FUNDING AND ACCOUNTABILITY TABLES
    Funding {
        int FundingID PK
        int InquiryID FK
        decimal AmountAwarded
        date AwardDate
    }

    ProjectFunding {
        int ProjectFundingID PK
        int ProjectID FK
        int FundingID FK
        int AmountAllocated
        timestamp date
    }

    AccountabilityDocuments {
        int DocumentID PK
        text DocumentTitle
        text DocumentType
        int FiscalYear
        date PublishedDate
        text PublicURL
    }

    %% FIELD PROJECT TABLES
    Projects {
        int ProjectID PK
        text ProjectName UK
        int PillarID FK
    }

    ProjectEntries {
        int EntryID PK
        int ProjectID FK
        timestamp Timestamp
        text EntryType
        text LocationGPS
        int PeopleServed
        int Employees
        decimal Hours
        decimal MonthlyRevenue
        text Note
        int StaffID FK
    }

    ProjectPhotos {
        int PhotoID PK
        int EntryID FK
        text PhotoName
        boolean AllConsentRecorded
    }

    PhotoPeople {
        int PersonID PK
        text PersonFirstName
        text PersonLastName
    }

    PhotoConsent {
        int ConsentID PK
        int PhotoID FK
        int PersonID FK
        text ConsentGivenBy
        date ConsentDate
        text GuardianName
    }

    ProjectReviewStatus {
        int PhotoID PK,FK
        text ReviewStatus
    }
```