/**
 * Google Forms Quiz Score Emailer
 * Built using official Google Forms API reference
 */

function onFormSubmit(e) {
  console.log("=== Form Submission Started ===");
  
  try {
    // Get the form and response using official API
    const form = FormApp.getActiveForm();
    const formResponse = e.response;
    
    // Basic form information
    const formTitle = form.getTitle();
    const isQuiz = form.isQuiz();
    const respondentEmail = formResponse.getRespondentEmail();
    const timestamp = formResponse.getTimestamp();
    
    console.log("Form Title:", formTitle);
    console.log("Is Quiz:", isQuiz);
    console.log("Respondent Email:", respondentEmail);
    console.log("Timestamp:", timestamp);
    
    // Get all item responses from the form response
    const itemResponses = formResponse.getItemResponses();
    console.log("Number of item responses:", itemResponses.length);
    
    // Calculate score if this is a quiz
    let totalScore = 0;
    let maxScore = 0;
    let scoreBreakdown = "";
    
    if (isQuiz) {
      const scoreData = calculateQuizScore(itemResponses);
      totalScore = scoreData.score;
      maxScore = scoreData.maxScore;
      scoreBreakdown = scoreData.breakdown;
    }
    
    console.log("Total Score:", totalScore);
    console.log("Max Score:", maxScore);
    
    // Get all responses for email
    const responseDetails = getResponseDetails(itemResponses);
    
    // Send emails
    if (respondentEmail) {
      sendResponderEmail(formTitle, respondentEmail, timestamp, totalScore, maxScore, scoreBreakdown, responseDetails, isQuiz);
    } else {
      console.log("No respondent email provided");
    }
    
    sendOwnerEmail(formTitle, respondentEmail, timestamp, totalScore, maxScore, scoreBreakdown, responseDetails, isQuiz);
    
    console.log("=== Form Submission Complete ===");
    
  } catch (error) {
    console.error("Error in onFormSubmit:", error);
    
    // Send error notification to owner
    try {
      const ownerEmail = Session.getActiveUser().getEmail();
      GmailApp.sendEmail(
        ownerEmail,
        'Form Script Error',
        `Error processing form submission: ${error.toString()}\n\nStack trace: ${error.stack}`
      );
    } catch (emailError) {
      console.error("Could not send error email:", emailError);
    }
  }
}

function calculateQuizScore(itemResponses) {
  let totalScore = 0;
  let maxScore = 0;
  let breakdown = "";
  
  console.log("Calculating quiz scores...");
  
  itemResponses.forEach((itemResponse, index) => {
    const item = itemResponse.getItem();
    const itemType = item.getType();
    const userResponse = itemResponse.getResponse();
    const questionTitle = item.getTitle() || `Question ${index + 1}`;
    
    console.log(`\nProcessing: ${questionTitle}`);
    console.log(`Type: ${itemType}`);
    console.log(`User Response: ${userResponse}`);
    
    // Handle Multiple Choice questions
    if (itemType === FormApp.ItemType.MULTIPLE_CHOICE) {
      const mcItem = item.asMultipleChoiceItem();
      const points = mcItem.getPoints();
      
      if (points > 0) {
        maxScore += points;
        
        // Get all choices and find the correct one
        const choices = mcItem.getChoices();
        let correctChoice = null;
        
        choices.forEach(choice => {
          if (choice.isCorrectAnswer()) {
            correctChoice = choice;
          }
        });
        
        const correctValue = correctChoice ? correctChoice.getValue() : null;
        console.log(`Correct Answer: ${correctValue}`);
        console.log(`Points Available: ${points}`);
        
        // Check if user got it right
        if (userResponse === correctValue) {
          totalScore += points;
          breakdown += `${questionTitle}: ✓ ${points}/${points} points\n`;
          console.log("CORRECT!");
        } else {
          breakdown += `${questionTitle}: ✗ 0/${points} points\n`;
          console.log("INCORRECT");
        }
      }
    }
    
    // Handle Checkbox questions
    else if (itemType === FormApp.ItemType.CHECKBOX) {
      const cbItem = item.asCheckboxItem();
      const points = cbItem.getPoints();
      
      if (points > 0) {
        maxScore += points;
        
        // Get all choices and find correct ones
        const choices = cbItem.getChoices();
        const correctValues = [];
        
        choices.forEach(choice => {
          if (choice.isCorrectAnswer()) {
            correctValues.push(choice.getValue());
          }
        });
        
        console.log(`Correct Answers: [${correctValues.join(', ')}]`);
        console.log(`Points Available: ${points}`);
        
        // Normalize user responses (could be string or array)
        const userResponses = Array.isArray(userResponse) ? userResponse : [userResponse];
        
        // Check if user selected exactly the correct answers
        const isCorrect = correctValues.length === userResponses.length &&
                         correctValues.every(val => userResponses.includes(val)) &&
                         userResponses.every(val => correctValues.includes(val));
        
        if (isCorrect) {
          totalScore += points;
          breakdown += `${questionTitle}: ✓ ${points}/${points} points\n`;
          console.log("CORRECT!");
        } else {
          breakdown += `${questionTitle}: ✗ 0/${points} points\n`;
          console.log("INCORRECT");
        }
      }
    }
  });
  
  return {
    score: totalScore,
    maxScore: maxScore,
    breakdown: breakdown
  };
}

function getResponseDetails(itemResponses) {
  let details = "";
  
  itemResponses.forEach((itemResponse, index) => {
    const item = itemResponse.getItem();
    const response = itemResponse.getResponse();
    const title = item.getTitle() || `Question ${index + 1}`;
    
    details += `${title}: ${response}\n`;
  });
  
  return details;
}

function sendResponderEmail(formTitle, email, timestamp, score, maxScore, breakdown, responses, isQuiz) {
  console.log("Sending email to responder:", email);
  
  if (isQuiz && maxScore > 0) {
    const percentage = Math.round((score / maxScore) * 100);
    const subject = `Quiz Results: ${formTitle}`;
    
    const textBody = `
Quiz Results for: ${formTitle}

Your Score: ${score}/${maxScore} (${percentage}%)
Submitted: ${timestamp}

Score Breakdown:
${breakdown}

Your Responses:
${responses}

Thank you for taking the quiz!
    `.trim();
    
    // HTML email with color-coded score
    const scoreColor = percentage >= 80 ? '#4CAF50' : percentage >= 60 ? '#FF9800' : '#F44336';
    
    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1976D2;">Quiz Results: ${formTitle}</h2>
        
        <div style="background-color: #f5f5f5; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Submitted:</strong> ${timestamp}</p>
        </div>
        
        <div style="background-color: ${scoreColor}; color: white; padding: 25px; border-radius: 8px; text-align: center; margin: 20px 0;">
          <h3 style="margin: 0; font-size: 18px;">Your Score</h3>
          <h1 style="margin: 10px 0; font-size: 36px;">${score}/${maxScore}</h1>
          <h2 style="margin: 0; font-size: 24px;">${percentage}%</h2>
        </div>
        
        <div style="margin: 20px 0;">
          <h4>Score Breakdown:</h4>
          <pre style="background-color: #f5f5f5; padding: 15px; border-radius: 8px; white-space: pre-wrap; font-family: monospace;">${breakdown}</pre>
        </div>
        
        <div style="margin: 20px 0;">
          <h4>Your Responses:</h4>
          <pre style="background-color: #f9f9f9; padding: 15px; border-radius: 8px; white-space: pre-wrap; font-family: monospace;">${responses}</pre>
        </div>
        
        <p style="color: #666; font-size: 12px; margin-top: 30px;">
          This is an automated message from ${formTitle}
        </p>
      </div>
    `;
    
    GmailApp.sendEmail(email, subject, textBody, { htmlBody: htmlBody });
  } else {
    // Regular form (not a quiz)
    const subject = `Form Submission Confirmation: ${formTitle}`;
    const textBody = `
Thank you for your submission: ${formTitle}

Submitted: ${timestamp}

Your Responses:
${responses}

Thank you!
    `.trim();
    
    GmailApp.sendEmail(email, subject, textBody);
  }
  
  console.log("Responder email sent successfully");
}

function sendOwnerEmail(formTitle, respondentEmail, timestamp, score, maxScore, breakdown, responses, isQuiz) {
  const ownerEmail = Session.getActiveUser().getEmail();
  console.log("Sending email to owner:", ownerEmail);
  
  if (isQuiz && maxScore > 0) {
    const percentage = Math.round((score / maxScore) * 100);
    const subject = `New Quiz Submission: ${formTitle}`;
    
    const textBody = `
New Quiz Submission: ${formTitle}

Respondent: ${respondentEmail || 'Anonymous'}
Score: ${score}/${maxScore} (${percentage}%)
Submitted: ${timestamp}

Score Breakdown:
${breakdown}

All Responses:
${responses}
    `.trim();
    
    const scoreColor = percentage >= 80 ? '#4CAF50' : percentage >= 60 ? '#FF9800' : '#F44336';
    
    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2 style="color: #1976D2;">New Quiz Submission: ${formTitle}</h2>
        
        <div style="background-color: #e3f2fd; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p><strong>Respondent:</strong> ${respondentEmail || 'Anonymous'}</p>
          <p><strong>Submitted:</strong> ${timestamp}</p>
        </div>
        
        <div style="background-color: ${scoreColor}; color: white; padding: 20px; border-radius: 8px; text-align: center; margin: 20px 0;">
          <h3 style="margin: 0;">Score: ${score}/${maxScore} (${percentage}%)</h3>
        </div>
        
        <div style="margin: 20px 0;">
          <h4>Score Breakdown:</h4>
          <pre style="background-color: #f5f5f5; padding: 15px; border-radius: 8px; white-space: pre-wrap; font-family: monospace;">${breakdown}</pre>
        </div>
        
        <div style="margin: 20px 0;">
          <h4>All Responses:</h4>
          <pre style="background-color: #f9f9f9; padding: 15px; border-radius: 8px; white-space: pre-wrap; font-family: monospace;">${responses}</pre>
        </div>
      </div>
    `;
    
    GmailApp.sendEmail(ownerEmail, subject, textBody, { htmlBody: htmlBody });
  } else {
    // Regular form submission
    const subject = `New Form Submission: ${formTitle}`;
    const textBody = `
New Form Submission: ${formTitle}

Respondent: ${respondentEmail || 'Anonymous'}
Submitted: ${timestamp}

Responses:
${responses}
    `.trim();
    
    GmailApp.sendEmail(ownerEmail, subject, textBody);
  }
  
  console.log("Owner email sent successfully");
}

/**
 * Install the form submission trigger
 * Run this function once after setting up the script
 */
function installTrigger() {
  try {
    // Remove any existing triggers to avoid duplicates
    const triggers = ScriptApp.getProjectTriggers();
    triggers.forEach(trigger => {
      if (trigger.getHandlerFunction() === 'onFormSubmit') {
        ScriptApp.deleteTrigger(trigger);
      }
    });
    
    // Create new form submission trigger
    ScriptApp.newTrigger('onFormSubmit')
      .onFormSubmit()
      .create();
    
    console.log('Form submission trigger installed successfully!');
    
    // Also log form info for verification
    const form = FormApp.getActiveForm();
    console.log('Form Title:', form.getTitle());
    console.log('Form ID:', form.getId());
    console.log('Is Quiz:', form.isQuiz());
    
  } catch (error) {
    console.error('Error installing trigger:', error);
  }
}

/**
 * Remove all triggers
 * Use this to uninstall the script
 */
function removeTriggers() {
  try {
    const triggers = ScriptApp.getProjectTriggers();
    triggers.forEach(trigger => {
      ScriptApp.deleteTrigger(trigger);
    });
    
    console.log('All triggers removed successfully!');
  } catch (error) {
    console.error('Error removing triggers:', error);
  }
}
