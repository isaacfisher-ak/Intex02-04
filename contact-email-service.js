// Email delivery is optional and is initialized only when a sender is supplied.
const { SESv2Client, SendEmailCommand } = require('@aws-sdk/client-sesv2');

const fromAddress = String(process.env.CONTACT_FORM_FROM_EMAIL || '').trim();
const region = process.env.CONTACT_FORM_REGION ||
  process.env.AWS_REGION ||
  process.env.COGNITO_REGION ||
  'us-west-2';
const client = fromAddress ? new SESv2Client({ region }) : null;

function isConfigured() {
  // Validate sender format locally before constructing an SES command.
  return Boolean(client &&
    fromAddress.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fromAddress));
}

async function sendContactMessage({ recipient, replyTo, subject, text }) {
  if (!isConfigured()) {
    throw new Error('CONTACT_FORM_FROM_EMAIL must be set to a verified SES sender address.');
  }

  const result = await client.send(new SendEmailCommand({
    FromEmailAddress: fromAddress,
    Destination: { ToAddresses: [recipient] },
    ReplyToAddresses: [replyTo],
    Content: {
      Simple: {
        Subject: { Data: subject, Charset: 'UTF-8' },
        Body: { Text: { Data: text, Charset: 'UTF-8' } },
      },
    },
  }));
  return result.MessageId;
}

module.exports = {
  isConfigured,
  sendContactMessage,
};
